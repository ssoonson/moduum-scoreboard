// 점수판 화면의 동작: 점수 올리기/내리기, 저장, 펼치기/접기
const STORAGE_KEY = 'moduum-scores-v1';
const COLORS = [
  '#ef5350', '#ffa726', '#fdd835', '#66bb6a', '#29b6f6', '#5c6bc0',
  '#ab47bc', '#ec407a', '#26a69a', '#8d6e63', '#78909c', '#d4e157',
];
// 모둠 상징으로 고를 수 있는 그림들
const SYMBOLS = [
  '🦁', '🐯', '🐻', '🐰', '🦊', '🐼', '🐶', '🐱',
  '🐸', '🐧', '🦄', '🐬', '🦋', '🐝', '🐢', '🦖',
  '🌞', '🌙', '⭐', '🌈', '🔥', '⚡', '❄️', '🌸',
  '🍀', '🍎', '🍓', '🍕', '🚀', '⚽', '🎵', '💎',
];
const MAX_GROUPS = 12;
const COLLAPSE_DELAY = 0; // 마우스가 나간 뒤 접히기까지 (밀리초, 0 = 바로)

const body = document.body;
const listEl = document.getElementById('groups');
const editBtn = document.getElementById('editBtn');
const monitorBtn = document.getElementById('monitorBtn');
const closeBtn = document.getElementById('closeBtn');
const addBtn = document.getElementById('addBtn');
const resetBtn = document.getElementById('resetBtn');

let groups = load();
let editMode = false;
let bumpedId = null;
let pickerFor = null; // 상징 고르기 창이 열린 모둠 id
let fileDialogOpen = false; // 파일 고르는 창이 열려 있는 동안은 접지 않음

// 불러온 그림 파일들 (다른 모둠에서도 다시 고를 수 있게 보관)
const IMAGES_KEY = 'moduum-custom-images-v1';
const MAX_IMAGES = 16;
let customImages = loadImages();
let collapseTimer = null;

// ---------- 저장 / 불러오기 ----------
function defaultGroups() {
  return Array.from({ length: 6 }, (_, i) => ({
    id: i + 1, name: `${i + 1}모둠`, score: 0, color: COLORS[i], symbol: SYMBOLS[i],
  }));
}
function unusedSymbol(list) {
  const used = new Set(list.map((g) => g.symbol));
  return SYMBOLS.find((s) => !used.has(s)) || SYMBOLS[0];
}
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved) && saved.length) {
      // 예전 버전에서 저장된 모둠에는 상징이 없으므로 채워 줌
      saved.forEach((g) => { if (!g.symbol) g.symbol = unusedSymbol(saved); });
      return saved;
    }
  } catch (e) { /* 저장된 값이 없거나 깨졌으면 기본값 */ }
  return defaultGroups();
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(groups)); } catch (e) { /* 무시 */ }
}
function loadImages() {
  try {
    const saved = JSON.parse(localStorage.getItem(IMAGES_KEY));
    if (Array.isArray(saved)) return saved;
  } catch (e) { /* 무시 */ }
  return [];
}
function saveImages() {
  try { localStorage.setItem(IMAGES_KEY, JSON.stringify(customImages)); } catch (e) { /* 무시 */ }
}

// 상징은 이모지 글자이거나, 그림 파일(data:image/...)일 수 있음
function isImage(symbol) {
  return typeof symbol === 'string' && symbol.startsWith('data:image/');
}
function fillSymbol(target, symbol) {
  if (isImage(symbol)) {
    const img = document.createElement('img');
    img.src = symbol;
    img.alt = '';
    target.append(img);
  } else {
    target.textContent = symbol;
  }
}

// 그림 파일을 128x128 정사각형으로 줄여서 저장 (비율 유지, 남는 곳은 투명)
function resizeImage(file) {
  return readAsDataUrl(file).then((url) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const SIZE = 128;
      const canvas = document.createElement('canvas');
      canvas.width = SIZE;
      canvas.height = SIZE;
      const scale = Math.min(SIZE / img.width, SIZE / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      canvas.getContext('2d').drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('그림을 읽을 수 없어요. PNG나 JPG 파일인지 확인해 주세요.'));
    img.src = url;
  }));
}

// 파일을 data: 주소로 읽기 (앱 보안 설정에서 허용된 방식)
function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('파일을 열 수 없어요.'));
    reader.readAsDataURL(file);
  });
}

// ---------- 화면 그리기 ----------
function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function render() {
  const top = Math.max(...groups.map((g) => g.score));
  listEl.replaceChildren();

  for (const g of groups) {
    const isLeader = top > 0 && g.score === top;
    const li = el('li', 'group' + (isLeader ? ' leader' : ''));
    li.style.setProperty('--c', g.color);

    const bar = el('div', 'bar');
    bar.style.background = g.color;
    const crown = el('span', 'crown', isLeader ? '👑' : '');
    const symbol = el('button', 'symbol' + (pickerFor === g.id ? ' open' : ''));
    fillSymbol(symbol, g.symbol);
    symbol.title = '클릭해서 상징 바꾸기';
    symbol.addEventListener('click', () => {
      pickerFor = pickerFor === g.id ? null : g.id;
      render();
      fitHeight();
    });
    const name = el('span', 'name', g.name);
    name.title = '클릭해서 이름 바꾸기';
    name.addEventListener('click', () => startRename(g, name));
    const score = el('span', 'score' + (g.id === bumpedId ? ' bump' : ''), String(g.score));

    const btns = el('div', 'btns');
    if (editMode) {
      const del = el('button', 'del', '삭제');
      del.disabled = groups.length <= 1;
      del.addEventListener('click', () => removeGroup(g.id));
      btns.append(del);
    } else {
      btns.append(
        scoreButton('minus', '-1', g, -1),
        scoreButton('plus1', '+1', g, 1),
        scoreButton('plus5', '+5', g, 5),
      );
    }

    li.append(bar, crown, symbol, name, score, btns);
    listEl.append(li);
    if (pickerFor === g.id) listEl.append(symbolPicker(g));
  }

  addBtn.disabled = groups.length >= MAX_GROUPS;
  editBtn.classList.toggle('active', editMode);
  bumpedId = null;
}

function scoreButton(cls, label, g, delta) {
  const b = el('button', cls, label);
  b.addEventListener('click', () => {
    g.score += delta;
    bumpedId = g.id;
    save();
    render();
  });
  return b;
}

// 상징 고르기 창 (모둠 줄 바로 아래에 펼쳐짐)
function symbolPicker(g) {
  const li = el('li', 'picker');

  const choose = (s) => {
    g.symbol = s;
    pickerFor = null;
    save();
    render();
    fitHeight();
  };

  // 1) 그림 파일 불러오기 버튼
  const fileInput = el('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/png,image/jpeg,image/gif,image/webp';
  fileInput.hidden = true;
  const fileDone = () => {
    fileDialogOpen = false;
    clearTimeout(collapseTimer);
    collapseTimer = setTimeout(collapse, 1500); // 마우스가 밖에 있으면 잠시 뒤 접힘
  };
  fileInput.addEventListener('cancel', fileDone);
  fileInput.addEventListener('change', async () => {
    fileDone();
    const file = fileInput.files[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImage(file);
      customImages = [dataUrl, ...customImages.filter((s) => s !== dataUrl)].slice(0, MAX_IMAGES);
      saveImages();
      choose(dataUrl);
    } catch (e) {
      alert(e.message);
    }
  });
  const uploadBtn = el('button', 'upload', '🖼️ 그림 파일 불러오기 (PNG)');
  uploadBtn.addEventListener('click', () => {
    fileDialogOpen = true;
    fileInput.click();
  });
  li.append(uploadBtn, fileInput);

  // 2) 예전에 불러온 그림들
  for (const s of customImages) {
    const b = el('button', 'img-choice' + (s === g.symbol ? ' selected' : ''));
    fillSymbol(b, s);
    b.title = '클릭: 선택 / 오른쪽 클릭: 목록에서 지우기';
    b.addEventListener('click', () => choose(s));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      customImages = customImages.filter((x) => x !== s);
      saveImages();
      render();
      fitHeight();
    });
    li.append(b);
  }

  // 3) 기본 그림(이모지)들
  for (const s of SYMBOLS) {
    const b = el('button', s === g.symbol ? 'selected' : '', s);
    b.addEventListener('click', () => choose(s));
    li.append(b);
  }
  return li;
}

// ---------- 모둠 편집 ----------
function startRename(g, nameEl) {
  const input = el('input', 'name-input');
  input.value = g.name;
  input.maxLength = 12;
  nameEl.replaceWith(input);

  window.sidebar.setFocusable(true); // 키보드 입력을 받을 수 있게
  setTimeout(() => { input.focus(); input.select(); }, 50);

  let done = false;
  const finish = (commit) => {
    if (done) return;
    done = true;
    if (commit && input.value.trim()) g.name = input.value.trim();
    window.sidebar.setFocusable(false);
    save();
    render();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));
}

function addGroup() {
  if (groups.length >= MAX_GROUPS) return;
  const id = Math.max(0, ...groups.map((g) => g.id)) + 1;
  const used = new Set(groups.map((g) => g.color));
  const color = COLORS.find((c) => !used.has(c)) || COLORS[id % COLORS.length];
  groups.push({ id, name: `${groups.length + 1}모둠`, score: 0, color, symbol: unusedSymbol(groups) });
  save();
  render();
  fitHeight();
}

function removeGroup(id) {
  if (groups.length <= 1) return;
  groups = groups.filter((g) => g.id !== id);
  save();
  render();
  fitHeight();
}

// "한 번 더 누르면 실행" 버튼 (실수 방지)
function confirmButton(btn, normalText, confirmText, action) {
  let timer = null;
  btn.addEventListener('click', () => {
    if (btn.classList.contains('confirm')) {
      clearTimeout(timer);
      btn.classList.remove('confirm');
      btn.textContent = normalText;
      action();
      return;
    }
    btn.classList.add('confirm');
    btn.textContent = confirmText;
    timer = setTimeout(() => {
      btn.classList.remove('confirm');
      btn.textContent = normalText;
    }, 3000);
  });
}

confirmButton(resetBtn, '전체 초기화', '한 번 더 누르면 초기화', () => {
  groups.forEach((g) => { g.score = 0; });
  save();
  render();
});
confirmButton(closeBtn, '✕', '종료?', () => window.sidebar.quit());

editBtn.addEventListener('click', () => { editMode = !editMode; render(); });

// ---------- 띄울 모니터 고르기 (주모니터 ↔ 보조모니터) ----------
let monitorState = { monitor: 'primary', hasSecondary: false };
function showMonitorState(state) {
  monitorState = state;
  const onSecondary = state.monitor === 'secondary' && state.hasSecondary;
  monitorBtn.textContent = onSecondary ? '🖥 보조' : '🖥 주';
  monitorBtn.disabled = !state.hasSecondary && state.monitor === 'primary';
  if (!state.hasSecondary) {
    monitorBtn.title = state.monitor === 'secondary'
      ? '보조모니터가 연결되어 있지 않아 주모니터에 표시 중 (클릭: 주모니터로 고정)'
      : '보조모니터가 연결되어 있지 않아요';
  } else {
    monitorBtn.title = onSecondary
      ? '지금: 보조모니터 (클릭하면 주모니터로 옮김)'
      : '지금: 주모니터 (클릭하면 보조모니터로 옮김)';
  }
}
monitorBtn.addEventListener('click', () => {
  const next = monitorState.monitor === 'secondary' ? 'primary' : 'secondary';
  if (next === 'secondary' && !monitorState.hasSecondary) return;
  window.sidebar.setMonitor(next);
});
window.sidebar.onMonitorState(showMonitorState);
window.sidebar.getMonitor().then(showMonitorState);
addBtn.addEventListener('click', addGroup);

// ---------- 펼치기 / 접기 ----------
function contentHeight() {
  const header = document.querySelector('header').offsetHeight;
  const footer = document.querySelector('footer').offsetHeight;
  return header + listEl.scrollHeight + footer + 4;
}

function fitHeight() {
  if (!body.classList.contains('collapsed')) window.sidebar.expand(contentHeight());
}

function expand() {
  clearTimeout(collapseTimer);
  if (!body.classList.contains('collapsed')) return;
  body.classList.remove('collapsed');
  render();
  window.sidebar.expand(contentHeight());
}

function collapse() {
  if (body.classList.contains('collapsed') || fileDialogOpen) return;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  editMode = false;
  pickerFor = null;
  body.classList.add('collapsed');
  window.sidebar.collapse();
}

document.documentElement.addEventListener('mouseenter', expand);
document.documentElement.addEventListener('mousemove', () => clearTimeout(collapseTimer));
document.documentElement.addEventListener('mouseleave', () => {
  clearTimeout(collapseTimer);
  collapseTimer = setTimeout(collapse, COLLAPSE_DELAY);
});

// 앱을 처음 켜거나 다시 실행했을 때 3초 동안 펼쳐서 "여기 있어요" 알려 주기
function peek() {
  expand();
  clearTimeout(collapseTimer);
  collapseTimer = setTimeout(collapse, 3000);
}
window.sidebar.onPeek(peek);

render();
peek();

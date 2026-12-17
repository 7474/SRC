// SRC#Studio のスタンドアロン（index.html）。フォルダを開き、マップを選んでマップ作成ツールで編集し、保存する
import { loadWorkspace, findImage, imageNumbers, parseMap, serializeMap, autoConnectMap, studioCore, decodeText, previewData, findFile, parsePlacements, replacePlacementFileCoordinates, computeMoveRange, buildAssetReport, buildOutline, timelineBlocks, buildTimeline, insertTimelineMove, timelineScene } from './studio-core.js';
import { AssetsView } from './assets.js';
import { OutlineView } from './outline.js';
import { DataPreview } from './preview.js';
import { MapEditor, newMap } from './map-editor.js';
import { QuickBuilder } from './quick.js';
import { makeZip } from './zip.js';
import { storeForWeb, studioConfig, webIsSameOrigin, webPlayUrl } from './web-handoff.js';
import { DATA_SAMPLES, aiPromptFor, buildTrialBundle, normalizeDataKind } from './data-tools.js';
import { basicData, canWriteFolders, download, fromFileList, pickFolder } from './folders.js';
import { language, t } from './i18n.js';

const $ = s => document.querySelector(s);
const TABS = ['quick', 'map', 'data', 'assets', 'outline'];
const state = { app: null, scenario: null, roots: [], terrains: [], path: null, text: null, dirty: false, eventTexts: new Map(), dirtyEvents: new Map() };

document.documentElement.lang = language;
document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
document.querySelectorAll('[data-t-placeholder]').forEach(e => { e.placeholder = t(e.dataset.tPlaceholder); });
document.title = t('title');

const editor = new MapEditor($('#editor'), {
  loadImage,
  loadUnitImage: bitmap => loadDataImage('unit', bitmap),
  imageNumbers,
  serialize: serializeMap,
  autoConnect: autoConnectMap,
  computeMoveRange,
  onEditPlacement: (item, x, y) => editPlacement(item, x, y),
  timeline: {
    blocks: () => puppetBlocks(),
    build: (file, line) => buildTimeline(state.eventTexts.get(file) ?? '', line, editor.map),
    insertMove: async (file, after, name, x, y) => {
      const result = await insertTimelineMove(state.eventTexts.get(file) ?? '', after, name, x, y);
      await setEventText(file, result.text);
      return result;
    },
    editMove: async (file, line, x, y) => setEventText(file, await replacePlacementFileCoordinates(state.eventTexts.get(file) ?? '', line, x, y)),
    play: (file, line) => playScene(file, line),
  },
  onEdit: text => {
    state.text = text;
    setDirty(true);
  },
});

async function loadImage(bitmap, no) {
  const found = await findImage(bitmap, no);
  if (!found) {
    return null;
  }
  const bytes = await state.roots[found.root].read(found.path);
  return createImageBitmap(new Blob([bytes]));
}

// ---- データのプレビュー（7474/SRC#1643） ----

const data = { path: null, text: null, dirty: false, scratchpad: false, scratchpadKind: 'robot.txt', scratchpadText: '', lastResult: null };
const preview = new DataPreview($('#preview'), {
  loadImage: loadDataImage,
  compare: true,
  lines: () => (data.text ?? '').split(/\r?\n/),
  // 表で直した行を書き換え、プレビューを作り直す（保存は「データを保存」）
  editLines: async edits => {
    const eol = data.text.includes('\r\n') ? '\r\n' : '\n';
    const lines = data.text.split(/\r?\n/);
    for (const e of edits) {
      lines[e.line - 1] = e.text;
    }
    data.text = lines.join(eol);
    if (data.scratchpad) {
      data.scratchpadText = data.text;
      $('#scratchpad-text').value = data.text;
    } else {
      data.dirty = true;
      $('#save-data').disabled = false;
      updateDirtyTabs();
    }
    await renderData();
  },
  insertLines: async (afterLine, text) => {
    const eol = data.text.includes('\r\n') ? '\r\n' : '\n';
    const inserted = text.split('\n');
    if (!data.text) {
      data.text = inserted.join(eol);
    } else {
      const lines = data.text.split(/\r?\n/);
      const at = afterLine > 0 ? Math.min(afterLine, lines.length) : lines.length;
      lines.splice(at, 0, ...inserted);
      data.text = lines.join(eol);
    }
    if (data.scratchpad) {
      data.scratchpadText = data.text;
      $('#scratchpad-text').value = data.text;
    } else {
      data.dirty = true;
      $('#save-data').disabled = false;
      updateDirtyTabs();
    }
    await renderData();
  },
});

/** ユニット・パイロットの画像（SRC と同じく Bitmap/Unit・Bitmap/Pilot、次に Bitmap の直下） */
async function loadDataImage(kind, bitmap) {
  if (!bitmap || bitmap === '-.bmp') {
    return null;
  }
  const folder = kind === 'pilot' || kind === 'message' || kind === 'dialog' ? 'Pilot' : 'Unit';
  const found = await findFile([`Bitmap/${folder}/${bitmap}`, `Bitmap/${bitmap}`]);
  if (!found) {
    return null;
  }
  return createImageBitmap(new Blob([await state.roots[found.root].read(found.path)]));
}

function dataFiles() {
  return (state.scenario?.files ?? []).filter(f => /(^|\/)(robot|unit|pilot|pilot_message|pilot_dialog)\.txt$/i.test(f) && /^data\//i.test(f));
}

let trialSameOrigin = false;
void webIsSameOrigin().then(ok => {
  trialSameOrigin = ok;
  updateTrialButton();
});

function updateTrialButton() {
  const btn = $('#trial-battle');
  if (!btn) return;
  const hasEntries = (data.lastResult?.entries?.length ?? 0) > 0;
  btn.disabled = !trialSameOrigin || !hasEntries;
  btn.title = trialSameOrigin ? t('studio.trialBattleHint') : t('studio.trialBattleSameOrigin');
}

function renderDataFiles() {
  const select = $('#data-files');
  const files = dataFiles();
  select.innerHTML = files.map(f => `<option>${f.replace(/[&<>]/g, '')}</option>`).join('');
  if (files.length > 0 && !data.scratchpad) {
    $('#data-empty').hidden = true;
    $('#data-chooser').hidden = false;
    $('#data-file-picker').hidden = false;
    $('#save-data').hidden = false;
    $('#toggle-scratchpad').hidden = false;
    $('#toggle-scratchpad').textContent = t('studio.scratchpadToggle');
    $('#data-scratchpad').hidden = true;
    $('#preview').hidden = false;
    if (select.value) {
      showData(select.value);
    }
    return;
  }
  if (data.scratchpad) {
    $('#data-empty').hidden = true;
    $('#data-chooser').hidden = false;
    $('#data-file-picker').hidden = true;
    $('#save-data').hidden = true;
    $('#toggle-scratchpad').hidden = files.length === 0;
    $('#toggle-scratchpad').textContent = t('studio.scratchpadBack');
    $('#data-scratchpad').hidden = false;
    $('#preview').hidden = false;
    $('#scratchpad-kind').value = data.scratchpadKind;
    $('#scratchpad-text').value = data.scratchpadText;
    data.path = `scratchpad/${data.scratchpadKind}`;
    data.text = data.scratchpadText;
    void renderData();
    return;
  }
  // シナリオのフォルダを開くまでは、何をすればよいかだけを出す
  $('#data-empty').hidden = false;
  $('#data-chooser').hidden = true;
  $('#data-scratchpad').hidden = true;
  $('#preview').hidden = true;
  data.lastResult = null;
  updateTrialButton();
  preview.show({ kind: '', entries: [], errors: [] });
}

/** 汎用データとシナリオの sp.txt を先に読む（スペシャルパワーの参照を解く） */
async function systemTexts() {
  const result = [];
  for (const root of [...state.roots].reverse()) {
    for (const f of root.files.filter(x => /(^|\/)sp\.txt$/i.test(x))) {
      result.push({ name: `${root.name}/${f}`, text: decodeText(await root.read(f)) });
    }
  }
  return result;
}

/** メッセージ・ダイアログデータのプレビュー用に、パイロット・ユニット・イベントも一緒に渡す */
async function dataPreviewBefore(path) {
  const result = await systemTexts();
  if (!/(^|\/)(pilot_message|pilot_dialog)\.txt$/i.test(path)) {
    return result;
  }
  for (const root of [...state.roots].reverse()) {
    for (const f of root.files.filter(x => /^data\/.*(^|\/)(pilot|non_pilot|robot|unit)\.txt$/i.test(x))) {
      result.push({ name: `${root.name}/${f}`, text: decodeText(await root.read(f)) });
    }
  }
  for (const [evePath, eveText] of state.eventTexts) {
    result.push({ name: evePath, text: eveText });
  }
  return result;
}

async function showData(path) {
  if (data.dirty && !confirm(t('studio.unsaved'))) {
    $('#data-files').value = data.path;
    return;
  }
  data.path = path;
  data.text = decodeText(await state.scenario.read(path));
  data.dirty = false;
  $('#save-data').disabled = true;
  updateDirtyTabs();
  await renderData();
}

let renderDataSeq = 0;

/** プレビューを作り直す。ファイルを続けて切り替えたときなどに、前に始めた分が後から終わって画面を戻さないよう、最後に始めた分だけを出す */
async function renderData() {
  const seq = ++renderDataSeq;
  if (!data.path) {
    data.lastResult = null;
    updateTrialButton();
    return;
  }
  const result = await previewData(data.path.split('/').at(-1), data.text ?? '', await dataPreviewBefore(data.path));
  if (seq === renderDataSeq) {
    data.lastResult = result;
    updateTrialButton();
    preview.show(result);
  }
}

$('#save-data').addEventListener('click', async () => {
  const bytes = new TextEncoder().encode(data.text);
  if (state.scenario?.write) {
    await state.scenario.write(data.path, bytes);
    showMessage(t('studio.saved', `${state.scenario.name}/${data.path}`), 'info');
  } else {
    download(data.path, bytes);
  }
  data.dirty = false;
  $('#save-data').disabled = true;
  updateDirtyTabs();
});

$('#data-files').addEventListener('change', ev => showData(ev.target.value));

function enterScratchpad() {
  data.scratchpad = true;
  renderDataFiles();
  $('#scratchpad-text').focus();
}

$('#open-scratchpad').addEventListener('click', enterScratchpad);

$('#toggle-scratchpad').addEventListener('click', () => {
  if (!data.scratchpad && data.dirty && !confirm(t('studio.unsaved'))) {
    return;
  }
  data.scratchpad = !data.scratchpad;
  renderDataFiles();
});

let scratchpadTimer = null;
$('#scratchpad-text').addEventListener('input', ev => {
  data.scratchpadText = ev.target.value;
  data.text = data.scratchpadText;
  clearTimeout(scratchpadTimer);
  scratchpadTimer = setTimeout(() => { void renderData(); }, 200);
});

$('#scratchpad-kind').addEventListener('change', ev => {
  data.scratchpadKind = ev.target.value;
  data.path = `scratchpad/${data.scratchpadKind}`;
  void renderData();
});

$('#scratchpad-sample').addEventListener('click', () => {
  data.scratchpadText = DATA_SAMPLES[data.scratchpadKind] ?? DATA_SAMPLES['robot.txt'];
  data.text = data.scratchpadText;
  $('#scratchpad-text').value = data.scratchpadText;
  void renderData();
});

$('#scratchpad-copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText(data.text ?? '');
  showMessage(t('studio.scratchpadCopied'), 'info');
});

$('#scratchpad-download').addEventListener('click', () => {
  download(data.scratchpadKind, new TextEncoder().encode(data.text ?? ''));
});

async function copyAiPrompt() {
  const kind = data.scratchpad ? data.scratchpadKind : normalizeDataKind(data.path ?? 'robot.txt');
  await navigator.clipboard.writeText(aiPromptFor(kind));
  showMessage(t('studio.aiPromptCopied', kind), 'info');
}

$('#copy-ai-prompt').addEventListener('click', copyAiPrompt);
$('#copy-ai-prompt-empty').addEventListener('click', copyAiPrompt);

$('#trial-battle').addEventListener('click', async () => {
  const win = window.open('', '_blank');
  try {
    const bundle = await buildTrialBundle({
      kind: data.lastResult?.kind ?? '',
      entry: preview.selected,
      entries: data.lastResult?.entries ?? [],
      dataPath: data.path,
      dataText: data.text ?? '',
      scenario: data.scratchpad ? null : state.scenario,
      readFile: p => state.scenario.read(p),
    });
    const config = await studioConfig();
    const name = `${bundle.title}.zip`;
    await storeForWeb(name, makeZip(bundle.files), config.requires);
    const url = new URL(await webPlayUrl(name));
    url.searchParams.set('eve', bundle.eveName);
    if (win) {
      win.location.href = url.toString();
    } else {
      location.href = url.toString();
    }
    showMessage(t('studio.trialBattlePlaying', bundle.title), 'info');
  } catch (e) {
    win?.close();
    showMessage(t('studio.trialBattleFailed', e?.message ?? e));
  }
});

// ---- 素材の一覧（7474/SRC#1654） ----

const assetsView = new AssetsView($('#assets-view'), {
  onRefresh: () => renderAssets(),
  onMessage: (text, kind) => showMessage(text, kind),
  loadImage: async (foundIn, foundPath) => {
    const root = foundIn === 'scenario' ? state.scenario : foundIn === 'app' ? state.app : null;
    if (!root || !foundPath) {
      return null;
    }
    try {
      const bytes = await root.read(foundPath);
      return createImageBitmap(new Blob([bytes]));
    } catch {
      return null;
    }
  },
});

async function renderAssets() {
  const hasScenario = Boolean(state.scenario);
  $('#assets-empty').hidden = hasScenario;
  $('#assets-view').hidden = !hasScenario;
  if (!hasScenario) {
    assetsView.setData(null, '');
    return;
  }
  const roots = [
    { kind: 'scenario', name: state.scenario.name, files: state.scenario.files, read: p => state.scenario.read(p) },
    ...(state.app ? [{ kind: 'app', name: state.app.name === 'basic-data' ? t('studio.basicData') : state.app.name, files: state.app.files, read: p => state.app.read(p) }] : []),
  ];
  const report = await buildAssetReport(roots, 'json');
  const readme = await buildAssetReport(roots, 'readme');
  assetsView.setData(report, readme);
}

// ---- シナリオの見通し（7474/SRC#1692） ----

const outlineView = new OutlineView($('#outline-view'), {
  loadImage: loadDataImage,
  onRefresh: () => renderOutline(),
  onExport: async () => {
    const md = await buildOutline(state.scenario, 'md');
    download('見通し.md', new TextEncoder().encode(md));
  },
});
let renderOutlineSeq = 0;

async function renderOutline() {
  const hasScenario = Boolean(state.scenario);
  $('#outline-empty').hidden = hasScenario;
  $('#outline-view').hidden = !hasScenario;
  if (!hasScenario) {
    outlineView.setData(null);
    return;
  }
  const seq = ++renderOutlineSeq;
  try {
    const outline = await buildOutline(state.scenario, 'json');
    if (seq === renderOutlineSeq) {
      outlineView.setData(outline);
    }
  } catch (e) {
    showMessage(t('outline.error', String(e?.message ?? e)));
  }
}

function selectTab(tab) {
  for (const name of TABS) {
    $(`#tab-${name}`).setAttribute('aria-selected', String(tab === name));
    $(`#tab-${name}`).tabIndex = tab === name ? 0 : -1;
  }
  $('#map-section').hidden = tab !== 'map';
  $('#data-section').hidden = tab !== 'data';
  $('#assets-section').hidden = tab !== 'assets';
  $('#outline-section').hidden = tab !== 'outline';
  $('#quick-section').hidden = tab !== 'quick';
  $('#workspace').hidden = tab === 'quick';
  $('.files').hidden = tab !== 'map';
  if (tab === 'data') {
    renderDataFiles();
  }
  if (tab === 'assets') {
    void renderAssets();
  }
  if (tab === 'outline') {
    void renderOutline();
  }
  if (tab === 'quick') {
    quick.render();
  }
  try {
    localStorage.setItem('srcstudio.tab', tab);
  } catch {
    // 残せなくても切り替える
  }
}

$('#tab-quick').addEventListener('click', () => selectTab('quick'));
$('#tab-map').addEventListener('click', () => selectTab('map'));
$('#tab-data').addEventListener('click', () => selectTab('data'));
$('#tab-assets').addEventListener('click', () => selectTab('assets'));
$('#tab-outline').addEventListener('click', () => selectTab('outline'));
// タブは左右の矢印キーでも移る
$('.studio-tabs').addEventListener('keydown', ev => {
  const tabs = TABS;
  const current = tabs.findIndex(name => $(`#tab-${name}`).getAttribute('aria-selected') === 'true');
  const step = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
  if (step) {
    const next = tabs[(current + step + tabs.length) % tabs.length];
    selectTab(next);
    $(`#tab-${next}`).focus();
  }
});
// 空の画面のボタン（フォルダを開く・新しいマップ）は、上のボタンと同じ
document.querySelectorAll('[data-open="scenario"]').forEach(b => b.addEventListener('click', () => $('#open-scenario').click()));
document.querySelectorAll('[data-new-map]').forEach(b => b.addEventListener('click', () => $('#new-map').click()));

// ---- かんたん作成（7474/SRC#1659） ----

const quick = new QuickBuilder($('#quick-section'), {
  systemTexts,
  // 開いたシナリオのフォルダのマップ（マップ作成ツールで描いたもの）を場面に使える
  maps: () => state.scenario?.files.filter(f => f.toLowerCase().endsWith('.map')) ?? [],
  readMap: path => state.scenario.read(path),
  parseMap,
  terrains: () => state.terrains,
  loadImage,
  download,
  editMap: ({ width, height, mapText }) => openQuickMapInEditor(width, height, mapText),
});

function updateDirtyTabs() {
  const mapDirty = state.dirty || state.dirtyEvents.size > 0;
  $('#tab-map').dataset.dirty = mapDirty ? 'true' : '';
  $('#tab-map').title = mapDirty ? t('studio.dirtyBadge') : '';
  $('#tab-data').dataset.dirty = data.dirty ? 'true' : '';
  $('#tab-data').title = data.dirty ? t('studio.dirtyBadge') : '';
}

function setDirty(dirty) {
  state.dirty = dirty;
  $('#save').disabled = !dirty || !state.path;
  const badge = $('#file-name');
  badge.textContent = (state.path ?? '') + (dirty ? ' *' : '');
  badge.classList.toggle('dirty', dirty);
  updateDirtyTabs();
}

window.addEventListener('beforeunload', ev => {
  if (state.dirty || data.dirty || state.dirtyEvents.size > 0) {
    ev.preventDefault();
  }
});

async function loadScenarioEvents() {
  state.eventTexts.clear();
  state.dirtyEvents.clear();
  updateEventsUi();
  for (const path of state.scenario?.files.filter(f => f.toLowerCase().endsWith('.eve')) ?? []) {
    state.eventTexts.set(path, decodeText(await state.scenario.read(path)));
  }
}

async function refreshPlacements() {
  if (!state.path || state.eventTexts.size === 0) {
    editor.setPlacements([]);
    return;
  }
  const events = [...state.eventTexts.entries()].map(([path, text]) => ({ path, text }));
  editor.setPlacements(await parsePlacements(state.path, events));
}

/** 人形劇（7474/SRC#1694）で選べる塊。このマップの配置があるイベントファイルの塊（無ければ全部） */
async function puppetBlocks() {
  const norm = p => String(p).replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
  const files = new Set(editor.placements.map(p => norm(p.file)));
  const paths = [...state.eventTexts.keys()];
  const targets = paths.some(k => files.has(norm(k))) ? paths.filter(k => files.has(norm(k))) : paths;
  const blocks = [];
  for (const file of targets) {
    for (const b of await timelineBlocks(state.eventTexts.get(file))) {
      blocks.push({ ...b, file });
    }
  }
  return blocks;
}

/**
 * 場面の再生（7474/SRC#1694）。シナリオのフォルダ（書きかけのイベントとマップを含む）と、その場面だけを流す 場面の再生.eve を zip にして、
 * 同じサイトの SRC#Web に渡す（かんたん作成と同じ受け渡し）
 */
async function playScene(file, line) {
  // ポップアップを止められないよう、押したときに窓を開いてから中身を作る
  const win = window.open('', '_blank');
  try {
    const scene = await timelineScene(state.eventTexts.get(file) ?? '', line, state.path);
    if (!scene) {
      throw new Error(`${file}:${line}`);
    }
    const sceneName = '場面の再生.eve';
    const overrides = new Map([...state.dirtyEvents.entries()]);
    if (state.path && state.text != null) {
      overrides.set(state.path, state.text);
    }
    const files = [];
    for (const path of state.scenario.files) {
      if (/^\.srcsharp\//.test(path) || path === sceneName) {
        continue;
      }
      files.push({ path, data: overrides.has(path) ? overrides.get(path) : await state.scenario.read(path) });
    }
    files.push({ path: sceneName, data: scene });
    const config = await studioConfig();
    const name = `${state.scenario.name}（場面の再生）.zip`;
    await storeForWeb(name, makeZip(files), config.requires);
    const url = new URL(await webPlayUrl(name));
    url.searchParams.set('eve', sceneName);
    if (win) {
      win.location.href = url.toString();
    } else {
      location.href = url.toString();
    }
    const block = editor.puppetBlocks.find(b => b.file === file && b.line === line);
    showMessage(t('map.puppet.playing', block?.label ?? `${file}:${line}`), 'info');
  } catch (e) {
    win?.close();
    showMessage(t('map.puppet.playFailed', e?.message ?? e));
  }
}

async function setEventText(key, after) {
  if (after === state.eventTexts.get(key)) {
    return;
  }
  state.eventTexts.set(key, after);
  state.dirtyEvents.set(key, after);
  updateEventsUi();
  await refreshPlacements();
}

async function editPlacement(item, x, y) {
  const norm = p => String(p).replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
  const target = norm(item.file);
  const key = [...state.eventTexts.keys()].find(k => norm(k) === target);
  if (!key) {
    return;
  }
  const before = state.eventTexts.get(key);
  const after = await replacePlacementFileCoordinates(before, item.line, x, y);
  if (after === before) {
    return;
  }
  state.eventTexts.set(key, after);
  state.dirtyEvents.set(key, after);
  updateEventsUi();
  await refreshPlacements();
}

function updateEventsUi() {
  const n = state.dirtyEvents.size;
  const btn = $('#save-events');
  const status = $('#events-status');
  btn.hidden = n === 0;
  btn.textContent = state.scenario?.write ? t('studio.saveEvents') : t('studio.downloadEvents');
  status.hidden = n === 0;
  status.textContent = n > 0 ? t('studio.eventsDirty', [...state.dirtyEvents.keys()].join(', ')) : '';
  updateDirtyTabs();
}

/** 開いているフォルダから地形と画像を読み直す（画像を探す順はシナリオ → SRC 本体） */
async function reloadWorkspace() {
  state.roots = [state.scenario, state.app].filter(Boolean);
  $('#app-folder').textContent = t('studio.appFolder', state.app?.name === 'basic-data' ? t('studio.basicData') : state.app?.name ?? t('studio.none'));
  $('#scenario-folder').textContent = t('studio.scenarioFolder', state.scenario?.name ?? t('studio.none'));
  $('#studio-intro').hidden = Boolean(state.scenario);
  const result = await loadWorkspace(state.roots);
  state.terrains = result.terrains;
  const messages = [];
  if (result.errors.length) {
    messages.push(t('studio.terrainErrors', result.errors.join(' / ')));
  }
  if (result.terrains.length === 0) {
    messages.push(t('studio.noTerrain'));
  }
  showMessage(messages.join('\n'));
  editor.images.clear();
  editor.unitImages.clear();
  quick.images.clear();
  editor.setTerrains(result.terrains);
  await loadScenarioEvents();
  await refreshPlacements();
  renderMapList();
  if (!$('#data-section').hidden) {
    renderDataFiles();
  }
  if (!$('#assets-section').hidden) {
    await renderAssets();
  }
  if (!$('#outline-section').hidden) {
    await renderOutline();
  }
}

let messageTimer;

function showMessage(text, kind = 'warning') {
  clearTimeout(messageTimer);
  const box = $('#message');
  box.innerHTML = '';
  box.className = text ? kind : '';
  box.hidden = !text;
  if (!text) {
    return;
  }
  const span = document.createElement('span');
  span.className = 'message-text';
  span.textContent = text;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'message-close icon';
  close.textContent = '×';
  close.setAttribute('aria-label', t('studio.close'));
  close.addEventListener('click', () => showMessage(''));
  box.append(span, close);
  if (kind === 'info') {
    messageTimer = setTimeout(() => showMessage(''), 6000);
  }
}

function renderMapList() {
  const list = $('#maps');
  list.innerHTML = '';
  for (const path of state.scenario?.files.filter(f => f.toLowerCase().endsWith('.map')) ?? []) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = '#';
    a.textContent = path;
    if (state.path === path) {
      a.setAttribute('aria-current', 'page');
    }
    a.addEventListener('click', ev => {
      ev.preventDefault();
      openMap(path);
    });
    li.append(a);
    list.append(li);
  }
  $('#maps-section').hidden = !state.scenario;
}

async function confirmDiscard() {
  return !state.dirty || confirm(t('studio.unsaved'));
}

async function openQuickMapInEditor(width, height, mapText) {
  if (!(await confirmDiscard())) {
    return;
  }
  let map;
  if (mapText) {
    map = await parseMap(new TextEncoder().encode(mapText));
    if (map.error) {
      showMessage(t('studio.mapError', map.error), 'error');
      return;
    }
  } else {
    const first = state.terrains[0];
    map = newMap(width || 20, height || 15, { terrain: first?.id ?? 0, bitmap: 0 });
  }
  state.path = 'quick.map';
  state.text = mapText ?? await serializeMap(map);
  editor.setMap(map);
  setDirty(false);
  $('#apply-to-quick').hidden = false;
  renderMapList();
  showEditor();
  selectTab('map');
  editor.setPlacements([]);
}

$('#apply-to-quick').addEventListener('click', async () => {
  if (!editor.map) {
    return;
  }
  const text = state.text ?? await serializeMap(editor.map);
  $('#apply-to-quick').hidden = true;
  setDirty(false);
  selectTab('quick');
  await quick.applyCustomMap(text);
});

async function openMap(path) {
  if (!(await confirmDiscard())) {
    return;
  }
  const map = await parseMap(await state.scenario.read(path));
  if (map.error) {
    showMessage(t('studio.mapError', map.error), 'error');
    return;
  }
  state.path = path;
  state.text = null;
  $('#apply-to-quick').hidden = true;
  editor.setMap(map);
  setDirty(false);
  renderMapList();
  showEditor();
  await refreshPlacements();
}

$('#new-map').addEventListener('click', async () => {
  if (!(await confirmDiscard())) {
    return;
  }
  const name = prompt(t('studio.newMapName'), 'new.map');
  if (!name) {
    return;
  }
  const first = state.terrains[0];
  const map = newMap(20, 20, { terrain: first?.id ?? 0, bitmap: 0 });
  state.path = name.endsWith('.map') ? name : `${name}.map`;
  $('#apply-to-quick').hidden = true;
  editor.setMap(map);
  state.text = await serializeMap(map);
  setDirty(true);
  renderMapList();
  showEditor();
  await refreshPlacements();
});

function showEditor() {
  $('#editor').hidden = false;
  $('#map-empty').hidden = true;
}

$('#save').addEventListener('click', async () => {
  const bytes = new TextEncoder().encode(state.text);
  if (state.scenario?.write) {
    await state.scenario.write(state.path, bytes);
    setDirty(false);
    renderMapList();
    showMessage(t('studio.saved', `${state.scenario.name}/${state.path}`), 'info');
  } else {
    download(state.path, bytes);
    setDirty(false);
  }
});

$('#save-events').addEventListener('click', async () => {
  const saved = [];
  for (const [path, text] of state.dirtyEvents) {
    const bytes = new TextEncoder().encode(text);
    if (state.scenario?.write) {
      await state.scenario.write(path, bytes);
    } else {
      download(path, bytes);
    }
    saved.push(path);
  }
  state.dirtyEvents.clear();
  updateEventsUi();
  if (saved.length > 0 && state.scenario?.write) {
    showMessage(t('studio.eventsSaved', saved.join(', ')), 'info');
  }
});

$('#download').addEventListener('click', async () => {
  if (state.text == null && editor.map) {
    state.text = await serializeMap(editor.map);
  }
  if (state.text != null) {
    download(state.path ?? 'new.map', new TextEncoder().encode(state.text));
  }
});

// フォルダを開く。File System Access API があれば読み書きでき、無ければ <input webkitdirectory> で読むだけ
function setupFolderButton(button, input, id, assign) {
  button.addEventListener('click', async () => {
    if (canWriteFolders()) {
      try {
        assign(await pickFolder(id));
        await reloadWorkspace();
      } catch (e) {
        if (e.name !== 'AbortError') {
          showMessage(String(e), 'error');
        }
      }
    } else {
      input.click();
    }
  });
  input.addEventListener('change', async () => {
    if (input.files.length) {
      assign(fromFileList(input.files));
      await reloadWorkspace();
    }
  });
}

setupFolderButton($('#open-app'), $('#app-input'), 'srcsharp-app', f => { state.app = f; });
setupFolderButton($('#open-scenario'), $('#scenario-input'), 'srcsharp-scenario', f => { state.scenario = f; });

if (!canWriteFolders()) {
  showMessage(t('studio.readOnly'), 'info');
}
$('#save').hidden = !canWriteFolders();

// Ctrl+S / Cmd+S で開いているタブの未保存変更を保存する
document.addEventListener('keydown', ev => {
  if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== 's' || ev.altKey) {
    return;
  }
  if (!$('#map-section').hidden) {
    if (state.dirty && state.path) {
      ev.preventDefault();
      (canWriteFolders() ? $('#save') : $('#download')).click();
    } else if (state.dirtyEvents.size > 0) {
      ev.preventDefault();
      $('#save-events').click();
    }
  } else if (!$('#data-section').hidden && data.dirty) {
    ev.preventDefault();
    $('#save-data').click();
  }
});

(async () => {
  $('#loading').hidden = false;
  await studioCore();
  state.app = await basicData();
  await reloadWorkspace();
  // はじめて開いた人は、かんたん作成から（?tab= か、前に開いていたタブ）
  const params = new URLSearchParams(location.search);
  const matchup = params.get('matchup');
  let tab = matchup ? 'quick' : params.get('tab');
  try {
    tab ??= localStorage.getItem('srcstudio.tab');
  } catch {
    // localStorage を使えない
  }
  selectTab(TABS.includes(tab) ? tab : 'quick');
  await quick.restoreDraft();
  if (matchup) {
    await quick.applyMatchupParam(matchup);
    try {
      const cleaned = new URL(location.href);
      cleaned.searchParams.delete('matchup');
      history.replaceState(null, '', cleaned.toString());
    } catch {
      // URL を書き換えられなくても続ける
    }
  }
  $('#loading').hidden = true;
  document.body.dataset.ready = 'true';
})();

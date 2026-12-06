import {
  DEFAULT_STATE, clone, deepMerge, loadState, saveState, applyTheme, randomTheme,
  themeById, canvasPreset, paperPreset, sampleContent, makeInitialState,
} from './state.js';
import {
  SAMPLES, THEMES, CANVAS_PRESETS, PAPER_PRESETS, INK_COLORS, PAPER_COLORS, findSample,
} from './samples.js';
import { loadBuiltin, loadCustom } from './font.js';
import { createLayout } from './layout.js';
import { renderTo } from './renderer.js';
import { saveSingle, copyImage, parseBatch, validateBatch, exportBatch } from './export.js';
import { pickFolder, revealFile } from './platform.js';
import { getBackdropImage, normalizeFit, setBackdropImage } from './backdrop.js';
import { deleteBackdropBlob, loadBackdropBlob, saveBackdropBlob } from './backdrop-store.js';
import { ganzhiYear, seasonName, timeSignatureTemplates } from './date.js';

const $ = (id) => document.getElementById(id);
const MAX_BACKDROP_BYTES = 64 * 1024 * 1024;
const IMAGE_FILE_NAME = /\.(png|jpe?g|webp|gif|avif|bmp)$/i;

let state = loadState() || makeInitialState();
let metrics = null;
let builtinMetrics = null;
let customBuffer = null;
let currentLayout = null;
let renderTimer = null;
let saveTimer = null;
let lastOverflow = false;
let lastBlockOverflow = false;
let loading = true;

const QA_SCENES = [
  { theme: 'xuan', mode: 'vertical', content: sampleContent(SAMPLES[0]) },
  {
    theme: 'jiuzhi', mode: 'vertical', content: sampleContent(SAMPLES[1]),
    type: { punctuation: 'hide' }, frame: { style: 'double', grid: 'columns' },
  },
  { theme: 'xuan', mode: 'vertical', content: sampleContent(SAMPLES[4]) },
  {
    theme: 'xuan', mode: 'horizontal',
    content: {
      title: '题西林壁', author: '宋·苏轼',
      body: '横看成岭侧成峰，远近高低各不同。\n不识庐山真面目，只缘身在此山中。',
    },
    canvas: { preset: 'landscape', width: 1600, height: 1000 },
  },
  {
    theme: 'yedu', mode: 'horizontal',
    content: { title: '静夜思', author: '唐 · 李白', body: '床前明月光，疑是地上霜。\n举头望明月，低头思故乡。' },
  },
  {
    theme: 'songyan', mode: 'vertical',
    content: { title: '清欢', author: '', body: '人间有味是清欢', signature: '丙午年秋日 书' },
  },
  {
    theme: 'xuan', mode: 'vertical', content: sampleContent(SAMPLES[0]),
    canvas: { preset: 'phone', width: 1080, height: 1920 },
  },
  {
    theme: 'zhusha', mode: 'vertical',
    content: {
      title: '墨笺', author: '', signature: '丙午年 书',
      body: '纸上得来终觉浅，绝知此事要躬行。',
    },
  },
  {
    theme: 'xuan', mode: 'vertical',
    content: { title: '引号', author: '', body: '“明月”《静夜思》', signature: '' },
  },
  {
    theme: 'xuan', mode: 'horizontal', canvas: { preset: 'landscape', width: 1600, height: 1000 },
    content: { title: '引号', author: '', body: '“明月”《静夜思》', signature: '' },
  },
  {
    theme: 'xuan', mode: 'vertical',
    canvas: { preset: 'a4', width: 2480, height: 3508 },
    content: sampleContent(SAMPLES[0]),
  },
  {
    theme: 'xuan', mode: 'vertical',
    content: { title: '标点', author: '', body: '春：夏；秋！冬？', signature: '' },
  },
  {
    theme: 'xuan', mode: 'vertical',
    content: { title: '西文', author: '', body: '明月 ABC 2026 光', signature: '' },
  },
  {
    theme: 'xuan', mode: 'vertical',
    canvas: { preset: 'custom', width: 1920, height: 1080 },
    content: {
      title: '口供', author: '',
      body: '我不骗你，我不是什么诗人，\n纵然我爱的是白石的坚贞，\n青松和大海，鸦背驮着夕阳，\n黄昏里织满了蝙蝠的翅膀。\n你知道我爱英雄，还爱高山，\n我爱一幅国旗在风中招展，\n自从鹅黄到古铜色的菊花。\n记着我的粮食是一壶苦茶！\n可是还有一个我，你怕不怕？——\n苍蝇似的思想，垃圾桶里爬。',
      signature: '《死水》，闻一多，一九二七',
    },
    frame: { style: 'none', grid: 'columns', gridOpacity: 0.24 },
  },
  {
    theme: 'xuan', mode: 'vertical',
    content: { title: '', author: '', body: '他说：「明月。」', signature: '' },
  },
  {
    theme: 'xuan', mode: 'vertical',
    content: { title: '', author: '', body: '风……雨！？', signature: '' },
    type: { squeeze: 'half' },
  },
  {
    theme: 'xuan', mode: 'vertical',
    content: { title: '悬挂', author: '', body: '春眠不觉晓，处处闻啼鸟。', signature: '' },
    type: { hanging: true },
  },
];

const params = new URLSearchParams(location.search);
const qaMode = params.has('scene');
const qaRaw = params.get('raw') === '1';

/* ---------------- helpers ---------------- */

function setPath(obj, path, value) {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

function getPath(obj, path) {
  return path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj);
}

function afterChange() {
  saveSoon();
  scheduleRender();
}

function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveState(state), 320);
}

function scheduleRender() {
  if (!metrics || loading) return;
  clearTimeout(renderTimer);
  renderTimer = setTimeout(drawPreview, 40);
}

function toast(message, kind = '', action = null) {
  const wrap = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast' + (kind ? ' ' + kind : '');
  el.textContent = message;
  if (action) {
    const btn = document.createElement('button');
    btn.className = 'toast-action';
    btn.textContent = action.label;
    btn.addEventListener('click', () => { action.fn(); el.remove(); });
    el.appendChild(btn);
  }
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 320);
  }, action ? 9000 : 5200);
}

function insertAtCursor(input, text) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  input.setRangeText(text, start, end, 'end');
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function closeSignatureMenu() {
  const menu = $('sigMenu');
  if (menu.hidden) return;
  menu.hidden = true;
  $('sigTemplateBtn').setAttribute('aria-expanded', 'false');
}

function openSignatureMenu() {
  const menu = $('sigMenu');
  menu.replaceChildren();
  for (const tpl of timeSignatureTemplates(new Date())) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'sig-menu-item';
    item.setAttribute('role', 'menuitem');
    const text = document.createElement('span');
    text.textContent = tpl.text;
    const note = document.createElement('small');
    note.textContent = tpl.note;
    item.append(text, note);
    item.addEventListener('click', () => {
      const input = $('signatureInput');
      insertAtCursor(input, tpl.text);
      input.focus();
      closeSignatureMenu();
    });
    menu.appendChild(item);
  }
  menu.hidden = false;
  $('sigTemplateBtn').setAttribute('aria-expanded', 'true');
}

/* ---------------- UI build ---------------- */

function fillSelects() {
  $('themeSelect').innerHTML = THEMES.map((t) => `<option value="${t.id}">${t.name}</option>`).join('')
    + '<option value="custom">自定义</option>';

  $('canvasPreset').innerHTML = CANVAS_PRESETS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');

  $('paperPreset').innerHTML = PAPER_PRESETS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')
    + '<option value="custom">自定义</option>';

  $('sampleSelect').innerHTML = '<option value="">选择示例…</option>'
    + SAMPLES.map((s) => `<option value="${s.id}">${s.name}</option>`).join('');
}

function buildSwatches(container, colors, current, onPick) {
  container.innerHTML = '';
  for (const color of colors) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch';
    btn.style.background = color;
    btn.dataset.color = color;
    btn.title = color;
    if (current && current.toLowerCase() === color.toLowerCase()) btn.classList.add('active');
    btn.addEventListener('click', () => onPick(color));
    container.appendChild(btn);
  }
}

const RANGE_DEFS = [
  { id: 'titleScale', out: 'titleScaleOut', path: 'type.titleScale', fmt: (v) => v.toFixed(2) + '×' },
  { id: 'colGap', out: 'colGapOut', path: 'type.colGap', fmt: (v) => v.toFixed(2) + ' 字' },
  { id: 'lineGap', out: 'lineGapOut', path: 'type.lineGap', fmt: (v) => v.toFixed(2) + '×' },
  { id: 'tracking', out: 'trackingOut', path: 'type.tracking', fmt: (v) => Math.round(v * 100) + '%' },
  { id: 'blockScale', out: 'blockScaleOut', path: 'type.blockScale', fmt: (v) => Math.round(v * 100) + '%' },
  { id: 'textureRange', out: 'textureOut', path: 'paper.texture', fmt: (v) => Math.round(v * 100) + '%' },
  { id: 'stainRange', out: 'stainOut', path: 'paper.stains', fmt: (v) => Math.round(v * 100) + '%' },
  { id: 'vignetteRange', out: 'vignetteOut', path: 'paper.vignette', fmt: (v) => Math.round(v * 100) + '%' },
  { id: 'backdropOpacity', out: 'backdropOpacityOut', path: 'paper.backdrop.opacity', fmt: (v) => Math.round(v * 100) + '%' },
  { id: 'backdropWash', out: 'backdropWashOut', path: 'paper.backdrop.wash', fmt: (v) => Math.round(v * 100) + '%' },
  { id: 'frameWidth', out: 'frameWidthOut', path: 'frame.width', fmt: (v) => v.toFixed(1) + '×' },
  { id: 'frameInset', out: 'frameInsetOut', path: 'frame.inset', fmt: (v) => (v * 100).toFixed(1) + '%' },
  { id: 'gridOpacity', out: 'gridOpacityOut', path: 'frame.gridOpacity', fmt: (v) => Math.round(v * 100) + '%' },
  {
    id: 'qualityRange', out: 'qualityOut', path: 'export.quality',
    get: (v) => Math.round(v * 100), set: (v) => v / 100, fmt: (v) => v + '%',
  },
];

function syncUI() {
  $('titleInput').value = state.content.title;
  $('authorInput').value = state.content.author;
  $('bodyInput').value = state.content.body;
  $('signatureInput').value = state.content.signature;

  document.querySelectorAll('#modeSwitch button').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === state.mode);
  });

  $('themeSelect').value = state.theme;
  $('canvasPreset').value = state.canvas.preset;
  $('canvasW').value = state.canvas.width;
  $('canvasH').value = state.canvas.height;
  $('customSizeRow').hidden = state.canvas.preset !== 'custom';

  const shortSide = Math.min(state.canvas.width, state.canvas.height);
  $('sizeRange').max = Math.max(40, Math.round(shortSide * 0.22));
  $('sizeRange').value = state.type.autoSize ? 0 : Math.round(state.type.size);
  $('sizeOut').textContent = state.type.autoSize ? '自动' : `${Math.round(state.type.size)}px`;
  $('autoSize').checked = state.type.autoSize;

  for (const def of RANGE_DEFS) {
    const el = $(def.id);
    const out = $(def.out);
    const raw = getPath(state, def.path);
    el.value = def.get ? def.get(raw) : raw;
    if (out) out.textContent = def.fmt(def.get ? def.get(raw) : raw);
  }

  $('punctMode').value = state.type.punctuation;
  $('punctAlign').value = state.type.punctAlign;
  $('alignMode').value = state.type.align;
  $('digitOrient').value = state.type.digitOrient;
  $('columnBreak').value = state.type.columnBreak === 'hard' ? 'line' : (state.type.columnBreak || 'clause');
  $('squeeze').value = state.type.squeeze || 'adjacent';
  $('hanging').checked = !!state.type.hanging;
  $('latinSpace').checked = state.type.latinSpace !== false;
  $('quoteNormalize').checked = state.type.normalizeQuotes;

  $('paperPreset').value = state.paper.preset;
  $('paperColor').value = state.paper.color;
  $('inkColor').value = state.ink.color;

  const backdrop = state.paper.backdrop || {};
  const backdropName = backdrop.name || '';
  const backdropImage = getBackdropImage();
  $('backdropFit').value = normalizeFit(backdrop.fit);
  $('backdropOptions').hidden = !backdropName;
  $('backdropName').textContent = backdropName
    ? (backdropImage
      ? `${backdropName} · ${backdropImage.naturalWidth} × ${backdropImage.naturalHeight}`
      : `${backdropName}（未载入）`)
    : '未选择 · 支持 PNG / JPG / WebP';
  $('backdropName').classList.toggle('missing', !!backdropName && !backdropImage);

  $('frameStyle').value = state.frame.style;
  $('frameFollowInk').checked = !state.frame.color;
  $('frameColor').value = state.frame.color || state.ink.color;
  $('frameColor').disabled = !!state.frame.color ? false : true;
  $('gridStyle').value = state.frame.grid;
  $('cornerToggle').checked = state.frame.corners;

  $('exportFormat').value = state.export.format;
  $('qualityRow').hidden = state.export.format !== 'jpg';
  updateExportLabel();

  $('fontName').textContent = `当前：${state.customFont.name || '匯文明朝體'}`;
  $('rememberFont').checked = !!state.customFont.remember;

  buildSwatches($('paperSwatches'), PAPER_COLORS, state.paper.color, (color) => {
    state.paper.color = color;
    state.paper.preset = 'custom';
    syncUI();
    afterChange();
  });
  buildSwatches($('inkSwatches'), INK_COLORS, state.ink.color, (color) => {
    state.ink.color = color;
    syncUI();
    afterChange();
  });
}

function updateExportLabel() {
  const label = state.export.format === 'jpg' ? '导出 JPG' : '导出 PNG';
  $('exportBtn').textContent = label;
}

function applyQaScene() {
  const index = Number(params.get('scene'));
  const scene = QA_SCENES[Number.isFinite(index) ? index : 0] || QA_SCENES[0];
  let next = applyTheme(clone(DEFAULT_STATE), scene.theme || 'xuan');
  next = deepMerge(next, {
    mode: scene.mode || 'vertical',
    content: scene.content || next.content,
    canvas: scene.canvas || next.canvas,
    type: scene.type || {},
    frame: scene.frame || {},
    paper: scene.paper || {},
  });
  if (params.get('punct')) next.type.punctAlign = params.get('punct');
  state = next;
  document.body.classList.add('qa');
  if (qaRaw) document.body.classList.add('raw');
}

/* ---------------- rendering ---------------- */

function drawPreview() {
  if (!metrics) return;
  try {
    const layout = createLayout(state, metrics);
    currentLayout = layout;

    const canvas = $('preview');
    const wrap = $('stageWrap');
    let scale = 1;
    if (!qaRaw) scale = Math.min(1, 1500 / Math.max(layout.width, layout.height));
    renderTo(canvas, state, layout, scale, metrics);

    if (qaRaw) {
      canvas.style.width = layout.width + 'px';
      canvas.style.height = layout.height + 'px';
    } else {
      applyFit(layout, wrap);
    }
    updateMeta(layout);
    if (params.get('debug')) {
      const sample = layout.glyphs.find((g) => g.ch === '，') || layout.glyphs[0];
      document.title = JSON.stringify({
        align: state.type.punctAlign,
        size: layout.fit.size,
        count: layout.glyphs.length,
        sample,
        punctKeys: metrics ? Object.keys(metrics.punct).length : 0,
        hasComma: !!(metrics && metrics.punct['，']),
        hasBang: !!(metrics && metrics.punct['！']),
        bang: metrics && metrics.punct['！'],
        bangGlyph: layout.glyphs.find((g) => g.ch === '！'),
      });
    }
  } catch (err) {
    console.error(err);
    toast('渲染失败：' + err.message, 'error');
  }
}

function applyFit(layout, wrap = $('stageWrap')) {
  const canvas = $('preview');
  const padX = qaMode ? 0 : 68;
  const padY = qaMode ? 0 : 60;
  const availW = Math.max(120, wrap.clientWidth - padX);
  const availH = Math.max(120, wrap.clientHeight - padY);
  const fit = Math.min(availW / layout.width, availH / layout.height, 1);
  canvas.style.width = Math.round(layout.width * fit) + 'px';
  canvas.style.height = Math.round(layout.height * fit) + 'px';
}

function updateMeta(layout) {
  $('sizeMeta').textContent = `${layout.width} × ${layout.height}`;
  const fit = layout.fit;
  let text = `${fit.auto ? '自动字号' : '字号'} ${Math.round(fit.size)}px`;
  if (fit.overflow) text += ' · 内容偏长';
  if (fit.blockOverflow) text += ' · 文字块超界';
  const blockScale = Number(state.type.blockScale) || 1;
  if (Math.abs(blockScale - 1) > 0.001) text += ` · 整体 ${Math.round(blockScale * 100)}%`;
  $('fitMeta').textContent = text;
  $('modeMeta').textContent = layout.mode === 'vertical' ? '直排 · 右起' : '横排 · 居中';

  if (fit.overflow && !lastOverflow) {
    toast('内容超出画布，已缩至最小字号；可减少文字或加大画幅。');
  }
  if (fit.blockOverflow && !lastBlockOverflow) {
    toast('文字块已超出画布，可在预览中拖回或缩小。');
  }
  lastOverflow = fit.overflow;
  lastBlockOverflow = fit.blockOverflow;
}

/* ---------------- actions ---------------- */

async function generate() {
  if (!metrics) return;
  const btn = $('generateBtn');
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = '生成中…';
  try {
    const result = await saveSingle(state, metrics);
    if (result.savedPath === 'download') {
      toast('已开始下载：' + result.name);
    } else if (result.savedPath) {
      toast('已保存：' + result.name, '', {
        label: '打开文件夹',
        fn: () => revealFile(result.savedPath),
      });
    } else {
      toast('已取消保存');
    }
  } catch (err) {
    toast('导出失败：' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

async function copyCurrent() {
  try {
    await copyImage(state, metrics);
    toast('已复制到剪贴板');
  } catch (err) {
    toast('复制失败：' + err.message + '，请使用导出。', 'error');
  }
}

/* ---------------- bindings ---------------- */

function bindText(id, path, onAfter) {
  $(id).addEventListener('input', (e) => {
    setPath(state, path, e.target.value);
    if (onAfter) onAfter();
    afterChange();
  });
}

function bindRanges() {
  for (const def of RANGE_DEFS) {
    const el = $(def.id);
    const out = $(def.out);
    el.addEventListener('input', () => {
      const raw = Number(el.value);
      const value = def.set ? def.set(raw) : raw;
      setPath(state, def.path, value);
      if (out) out.textContent = def.fmt(raw);
      if (def.path === 'export.quality') updateExportLabel();
      afterChange();
    });
  }
}

function bindControls() {
  bindText('titleInput', 'content.title', () => { $('sampleSelect').value = ''; });
  bindText('authorInput', 'content.author', () => { $('sampleSelect').value = ''; });
  bindText('bodyInput', 'content.body', () => { $('sampleSelect').value = ''; });
  bindText('signatureInput', 'content.signature');

  $('modeSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-mode]');
    if (!btn) return;
    state.mode = btn.dataset.mode;
    document.querySelectorAll('#modeSwitch button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === state.mode);
    });
    afterChange();
  });

  $('sampleSelect').addEventListener('change', (e) => {
    if (!e.target.value) return;
    const sample = findSample(e.target.value);
    state.content = sampleContent(sample);
    syncUI();
    afterChange();
  });

  $('splitBtn').addEventListener('click', () => {
    const split = state.content.body
      .replace(/([，,。！？；;])/g, '$1\n')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .join('\n');
    if (!split) return;
    state.content.body = split;
    $('bodyInput').value = split;
    $('sampleSelect').value = '';
    afterChange();
  });

  document.querySelectorAll('[data-insert]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.insert;
      const text = kind === 'ganzhi' ? ganzhiYear() + '年' : seasonName() + '日';
      insertAtCursor($('signatureInput'), text);
    });
  });

  $('sigTemplateBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    if ($('sigMenu').hidden) openSignatureMenu();
    else closeSignatureMenu();
  });

  $('sigMenu').addEventListener('click', (e) => e.stopPropagation());

  $('signatureInput').addEventListener('input', closeSignatureMenu);

  document.addEventListener('click', (e) => {
    if ($('sigMenu').hidden) return;
    if (e.target.closest && e.target.closest('#sigMenu, #sigTemplateBtn')) return;
    closeSignatureMenu();
  });

  $('themeSelect').addEventListener('change', (e) => {
    if (e.target.value === 'custom') return;
    state = applyTheme(state, e.target.value);
    syncUI();
    afterChange();
    toast('已应用主题：' + themeById(state.theme).name);
  });

  $('shuffleBtn').addEventListener('click', () => {
    state = randomTheme(state);
    syncUI();
    afterChange();
    toast('换一版：' + themeById(state.theme).name);
  });

  $('canvasPreset').addEventListener('change', (e) => {
    const preset = canvasPreset(e.target.value);
    state.canvas.preset = preset.id;
    if (preset.w) {
      state.canvas.width = preset.w;
      state.canvas.height = preset.h;
    }
    $('customSizeRow').hidden = preset.id !== 'custom';
    syncUI();
    afterChange();
  });

  for (const [id, key] of [['canvasW', 'width'], ['canvasH', 'height']]) {
    $(id).addEventListener('change', (e) => {
      let value = Number(e.target.value);
      if (!Number.isFinite(value)) value = 1200;
      value = Math.max(480, Math.min(6000, Math.round(value)));
      e.target.value = value;
      state.canvas[key] = value;
      if (state.canvas.preset !== 'custom') {
        state.canvas.preset = 'custom';
        $('canvasPreset').value = 'custom';
        $('customSizeRow').hidden = false;
      }
      syncUI();
      afterChange();
    });
  }

  $('sizeRange').addEventListener('input', (e) => {
    const value = Number(e.target.value);
    if (value <= 0) {
      state.type.autoSize = true;
      state.type.size = 0;
    } else {
      state.type.autoSize = false;
      state.type.size = value;
    }
    $('autoSize').checked = state.type.autoSize;
    $('sizeOut').textContent = state.type.autoSize ? '自动' : `${value}px`;
    afterChange();
  });

  $('autoSize').addEventListener('change', (e) => {
    state.type.autoSize = e.target.checked;
    if (state.type.autoSize) {
      state.type.size = 0;
    } else if (!state.type.size) {
      state.type.size = Math.round(currentLayout ? currentLayout.fit.size : 80);
    }
    $('sizeRange').value = state.type.autoSize ? 0 : state.type.size;
    $('sizeOut').textContent = state.type.autoSize ? '自动' : `${Math.round(state.type.size)}px`;
    afterChange();
  });

  bindRanges();

  const preview = $('preview');
  let textDrag = null;

  function resetTextBlock() {
    state.type.blockScale = 1;
    state.type.blockOffsetX = 0;
    state.type.blockOffsetY = 0;
    syncUI();
    afterChange();
    toast('文字已复位');
  }

  preview.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!currentLayout) return;
    const rect = preview.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    textDrag = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: Number(state.type.blockOffsetX) || 0,
      offsetY: Number(state.type.blockOffsetY) || 0,
      width: rect.width,
      height: rect.height,
    };
    preview.classList.add('dragging');
    try { preview.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });

  preview.addEventListener('pointermove', (e) => {
    if (!textDrag || e.pointerId !== textDrag.pointerId) return;
    const dx = (e.clientX - textDrag.startX) / textDrag.width;
    const dy = (e.clientY - textDrag.startY) / textDrag.height;
    state.type.blockOffsetX = Math.max(-0.4, Math.min(0.4, textDrag.offsetX + dx));
    state.type.blockOffsetY = Math.max(-0.4, Math.min(0.4, textDrag.offsetY + dy));
    afterChange();
  });

  function endTextDrag(e) {
    if (!textDrag || (e && e.pointerId !== textDrag.pointerId)) return;
    const pointerId = textDrag.pointerId;
    textDrag = null;
    preview.classList.remove('dragging');
    try { preview.releasePointerCapture(pointerId); } catch { /* ignore */ }
    saveState(state);
  }

  preview.addEventListener('pointerup', endTextDrag);
  preview.addEventListener('pointercancel', endTextDrag);
  preview.addEventListener('dblclick', resetTextBlock);
  $('blockResetBtn').addEventListener('click', resetTextBlock);

  const selects = [
    ['punctMode', 'type.punctuation'],
    ['punctAlign', 'type.punctAlign'],
    ['alignMode', 'type.align'],
    ['digitOrient', 'type.digitOrient'],
    ['columnBreak', 'type.columnBreak'],
    ['squeeze', 'type.squeeze'],
    ['frameStyle', 'frame.style'],
    ['gridStyle', 'frame.grid'],
    ['exportFormat', 'export.format'],
  ];
  for (const [id, path] of selects) {
    $(id).addEventListener('change', (e) => {
      setPath(state, path, e.target.value);
      if (id === 'exportFormat') {
        $('qualityRow').hidden = e.target.value !== 'jpg';
        updateExportLabel();
      }
      syncUI();
      afterChange();
    });
  }

  $('quoteNormalize').addEventListener('change', (e) => {
    state.type.normalizeQuotes = e.target.checked;
    afterChange();
  });

  $('hanging').addEventListener('change', (e) => {
    state.type.hanging = e.target.checked;
    afterChange();
  });

  $('latinSpace').addEventListener('change', (e) => {
    state.type.latinSpace = e.target.checked;
    afterChange();
  });

  $('paperPreset').addEventListener('change', (e) => {
    const preset = paperPreset(e.target.value);
    if (!preset) return;
    state.paper.preset = preset.id;
    state.paper.color = preset.color;
    state.paper.texture = preset.texture;
    state.paper.stains = preset.stains;
    syncUI();
    afterChange();
  });

  $('paperColor').addEventListener('input', (e) => {
    state.paper.color = e.target.value;
    state.paper.preset = 'custom';
    $('paperPreset').value = 'custom';
    syncUI();
    afterChange();
  });

  $('backdropFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type) && !IMAGE_FILE_NAME.test(file.name)) {
      toast('请选择图片文件。', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_BACKDROP_BYTES) {
      toast('背景图过大，请选择 64 MB 以内的图片。', 'error');
      e.target.value = '';
      return;
    }
    try {
      const image = await decodeImageBlob(file);
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('图片尺寸无效');
      setBackdropImage(image);
      state.paper.backdrop.name = file.name;
      // 先清掉旧图，避免新图存不进去时下次启动恢复出旧图、文件名却对不上。
      await deleteBackdropBlob();
      const stored = await saveBackdropBlob(file, file.name, file.type);
      syncUI();
      afterChange();
      if (stored) {
        toast('已载入背景图：' + file.name);
      } else {
        toast('已载入背景图，但未能保存在本机，下次启动需重新选择。', 'error');
      }
    } catch (err) {
      toast('背景图载入失败：' + err.message, 'error');
    } finally {
      e.target.value = '';
    }
  });

  $('backdropFit').addEventListener('change', (e) => {
    state.paper.backdrop.fit = normalizeFit(e.target.value);
    afterChange();
  });

  $('backdropClearBtn').addEventListener('click', async () => {
    setBackdropImage(null);
    state.paper.backdrop.name = null;
    await deleteBackdropBlob();
    syncUI();
    afterChange();
    toast('已移除背景图');
  });

  $('inkColor').addEventListener('input', (e) => {
    state.ink.color = e.target.value;
    if (!state.frame.color) $('frameColor').value = e.target.value;
    syncUI();
    afterChange();
  });

  $('frameFollowInk').addEventListener('change', (e) => {
    if (e.target.checked) {
      state.frame.color = '';
    } else {
      state.frame.color = state.frame.color || state.ink.color;
    }
    syncUI();
    afterChange();
  });

  $('frameColor').addEventListener('input', (e) => {
    state.frame.color = e.target.value;
    $('frameFollowInk').checked = false;
    $('frameColor').disabled = false;
    afterChange();
  });

  $('seedBtn').addEventListener('click', () => {
    state.paper.seed = Math.floor(Math.random() * 1e9);
    afterChange();
    toast('已换一次纸纹');
  });

  $('generateBtn').addEventListener('click', generate);
  $('exportBtn').addEventListener('click', generate);
  $('copyBtn').addEventListener('click', copyCurrent);

  $('fontFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const ctx = await loadCustom(buffer, file.name.replace(/\.[^.]+$/, ''));
      metrics = ctx;
      customBuffer = buffer;
      state.customFont.name = file.name;
      $('fontName').textContent = `当前：${file.name}`;
      if (state.customFont.remember) await rememberFont(buffer, file.name);
      scheduleRender();
      toast('已载入字体：' + file.name);
    } catch (err) {
      toast('字体载入失败：' + err.message, 'error');
    } finally {
      e.target.value = '';
    }
  });

  $('rememberFont').addEventListener('change', async (e) => {
    state.customFont.remember = e.target.checked;
    if (e.target.checked) {
      if (customBuffer) {
        await rememberFont(customBuffer, state.customFont.name || '自定义字体');
        toast('已记住当前字体');
      } else {
        toast('当前是内置字体，已记录偏好；载入自定义字体后会保存。');
      }
    } else {
      await forgetFont();
      toast('已清除记住的字体');
    }
  });

  $('resetFont').addEventListener('click', async () => {
    metrics = builtinMetrics;
    customBuffer = null;
    state.customFont.name = null;
    $('fontName').textContent = '当前：匯文明朝體';
    await forgetFont();
    scheduleRender();
    toast('已恢复内置字体');
  });

  $('restoreBtn').addEventListener('click', async () => {
    if (!confirm('恢复默认设置？当前文字、样式与背景图都会被重置。')) return;
    setBackdropImage(null);
    await deleteBackdropBlob();
    state = makeInitialState();
    syncUI();
    afterChange();
    toast('已恢复默认设置');
  });

  document.querySelectorAll('.group-head').forEach((head) => {
    head.addEventListener('click', () => {
      const group = head.parentElement;
      group.dataset.open = group.dataset.open === 'true' ? 'false' : 'true';
    });
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  document.querySelectorAll('.modal').forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.hidden = true;
    });
  });

  $('aboutBtn').addEventListener('click', () => { $('aboutModal').hidden = false; });
  $('batchBtn').addEventListener('click', openBatch);
  $('parseBtn').addEventListener('click', () => renderBatchList(parseBatch($('batchInput').value)));
  $('importTxt').addEventListener('click', () => $('batchFile').click());
  $('batchFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    $('batchInput').value = await file.text();
    renderBatchList(parseBatch($('batchInput').value));
    e.target.value = '';
  });
  $('batchExportBtn').addEventListener('click', runBatchExport);

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      generate();
    }
    if (e.key === 'Escape') {
      closeSignatureMenu();
      document.querySelectorAll('.modal').forEach((m) => { m.hidden = true; });
    }
  });

  new ResizeObserver(() => {
    if (!currentLayout) return;
    if (qaRaw) return;
    applyFit(currentLayout);
  }).observe($('stageWrap'));
}

/* ---------------- batch ---------------- */

function defaultBatchText() {
  return SAMPLES.slice(0, 2).map((s) => `${s.title}\n${s.author}\n${s.body}`).join('\n---\n');
}

function openBatch() {
  $('batchModal').hidden = false;
  if (!$('batchInput').value.trim()) $('batchInput').value = defaultBatchText();
  renderBatchList(parseBatch($('batchInput').value));
}

function renderBatchList(poems) {
  const list = $('batchList');
  list.innerHTML = '';
  if (!poems.length) {
    list.innerHTML = '<div class="batch-item"><span>还没有可导出的诗文。</span></div>';
    return;
  }
  poems.forEach((poem, i) => {
    const row = document.createElement('div');
    row.className = 'batch-item';
    row.innerHTML = `<b>${i + 1}. ${escapeHtml(poem.title)}</b><span>${escapeHtml(poem.author || '佚名')}</span><span>${poem.body.length} 字</span>`;
    list.appendChild(row);
  });
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

async function runBatchExport() {
  if (!metrics) return;
  const poems = parseBatch($('batchInput').value);
  const problem = validateBatch(poems);
  if (problem) {
    toast(problem, 'error');
    return;
  }
  const folder = await pickFolder();
  if (!folder) return;

  const btn = $('batchExportBtn');
  const progress = $('batchProgress');
  const bar = progress.querySelector('i');
  const label = progress.querySelector('span');
  btn.disabled = true;
  progress.hidden = false;
  try {
    const results = await exportBatch(state, metrics, poems, folder, (done, total, title) => {
      bar.style.setProperty('--p', `${Math.round((done / total) * 100)}%`);
      label.textContent = `正在导出 ${done}/${total}：${title}`;
    });
    label.textContent = `已导出 ${results.length} 张`;
    toast(`批量导出完成：${results.length} 张`);
  } catch (err) {
    toast('批量导出失败：' + err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

function closeModal(id) {
  const el = $(id);
  if (el) el.hidden = true;
}

/* ---------------- custom font memory ---------------- */

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('mojian-fonts', 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('fonts')) req.result.createObjectStore('fonts');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function rememberFont(buffer, name) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('fonts', 'readwrite');
      tx.objectStore('fonts').put({ name, buffer, time: Date.now() }, 'custom');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* 记住失败不影响本次使用 */
  }
}

async function loadRememberedFont() {
  try {
    const db = await openDb();
    const value = await new Promise((resolve, reject) => {
      const tx = db.transaction('fonts', 'readonly');
      const req = tx.objectStore('fonts').get('custom');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return value;
  } catch {
    return null;
  }
}

async function forgetFont() {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('fonts', 'readwrite');
      tx.objectStore('fonts').delete('custom');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* ignore */
  }
}

/* ---------------- backdrop ---------------- */

function decodeImageBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片无法解码'));
    };
    image.src = url;
  });
}

async function restoreBackdrop() {
  if (!state.paper.backdrop.name) return;
  try {
    const saved = await loadBackdropBlob();
    if (!saved || !saved.blob) throw new Error('未找到保存的图片');
    const image = await decodeImageBlob(saved.blob);
    setBackdropImage(image);
    if (saved.name) state.paper.backdrop.name = saved.name;
  } catch {
    setBackdropImage(null);
    state.paper.backdrop.name = null;
    await deleteBackdropBlob();
    saveSoon();
    toast('背景图未能恢复，请重新选择。', 'error');
  }
}

/* ---------------- boot ---------------- */

async function loadFonts() {
  const bar = $('loadingBar');
  const hint = $('loadingHint');
  try {
    builtinMetrics = await loadBuiltin((p) => {
      bar.style.width = `${Math.round(p * 100)}%`;
      hint.textContent = p >= 1 ? '字体已就绪' : `匯文明朝體 · ${Math.round(p * 100)}%`;
    });
    metrics = builtinMetrics;
  } catch (err) {
    hint.textContent = '字体加载失败：' + err.message;
    hint.style.color = '#9c3a2e';
    return;
  }

  if (state.customFont.remember) {
    const remembered = await loadRememberedFont();
    if (remembered && remembered.buffer) {
      try {
        const ctx = await loadCustom(remembered.buffer, remembered.name || '自定义字体');
        metrics = ctx;
        customBuffer = remembered.buffer;
        state.customFont.name = remembered.name || '自定义字体';
      } catch {
        /* 记住的字体损坏时回退内置 */
      }
    }
  }

  $('fontName').textContent = `当前：${state.customFont.name || '匯文明朝體'}`;
  setTimeout(() => $('loading').classList.add('done'), 220);
  loading = false;
}

async function init() {
  fillSelects();
  bindControls();
  if (qaMode) applyQaScene();
  syncUI();
  await loadFonts();
  if (!metrics) return;
  await restoreBackdrop();
  syncUI();
  drawPreview();
}

init();

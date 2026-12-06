import { THEMES, CANVAS_PRESETS, PAPER_PRESETS, SAMPLES } from './samples.js';

export const STORAGE_KEY = 'mojian.v1';

export const DEFAULT_STATE = {
  v: 1,
  mode: 'vertical',
  content: {
    title: '静夜思',
    author: '唐·李白',
    body: '床前明月光，疑是地上霜。\n举头望明月，低头思故乡。',
    signature: '',
  },
  canvas: { preset: 'portrait', width: 1200, height: 1600, margin: 0.08 },
  type: {
    size: 0,
    autoSize: true,
    titleScale: 1.5,
    authorScale: 0.42,
    signatureScale: 0.5,
    colGap: 0.78,
    lineGap: 1.8,
    tracking: 0,
    blockScale: 1,
    blockOffsetX: 0,
    blockOffsetY: 0,
    punctuation: 'show',
    punctAlign: 'right-up',
    normalizeQuotes: true,
    digitOrient: 'rotate',
    autoFit: true,
    align: 'center',
    squeeze: 'adjacent',
    hanging: false,
    columnBreak: 'clause',
    latinSpace: true,
  },
  paper: {
    preset: 'xuan',
    color: '#f6f1e6',
    texture: 0.32,
    stains: 0.2,
    vignette: 0.1,
    seed: 20261105,
    // 自定义背景图：图片本身存 IndexedDB，这里只留元数据。
    backdrop: { name: null, fit: 'cover', opacity: 1, wash: 0.18 },
  },
  frame: {
    style: 'single',
    width: 1,
    color: '',
    inset: 0.045,
    grid: 'none',
    gridOpacity: 0.2,
    corners: false,
  },
  ink: { color: '#211d1a' },
  theme: 'xuan',
  export: { format: 'png', quality: 0.92 },
  customFont: { name: null, remember: false },
};

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function deepMerge(base, patch) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  if (!patch || typeof patch !== 'object') return out;
  for (const [key, val] of Object.entries(patch)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      out[key] = deepMerge(out[key] && typeof out[key] === 'object' ? out[key] : {}, val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (!saved || saved.v !== 1) return null;
    return deepMerge(clone(DEFAULT_STATE), saved);
  } catch {
    return null;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* 存储空间不可用时静默忽略 */
  }
}

export function themeById(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

export function applyTheme(state, id) {
  const theme = themeById(id);
  const next = deepMerge(clone(state), theme.patch);
  next.theme = id;
  return next;
}

export function randomTheme(state) {
  const pool = THEMES.filter((t) => t.id !== state.theme);
  const theme = pool[Math.floor(Math.random() * pool.length)] || THEMES[0];
  const next = deepMerge(clone(state), theme.patch);
  next.theme = theme.id;
  next.type.colGap = Math.round((0.7 + Math.random() * 0.28) * 100) / 100;
  next.type.titleScale = Math.round((1.36 + Math.random() * 0.24) * 100) / 100;
  return next;
}

export function sampleContent(sample) {
  return {
    title: sample.title,
    author: sample.author,
    body: sample.body,
    signature: sample.signature || '',
  };
}

export function canvasPreset(id) {
  return CANVAS_PRESETS.find((p) => p.id === id) || CANVAS_PRESETS[0];
}

export function paperPreset(id) {
  return PAPER_PRESETS.find((p) => p.id === id) || PAPER_PRESETS[0];
}

export function makeInitialState() {
  return clone(DEFAULT_STATE);
}

export function firstSample() {
  return sampleContent(SAMPLES[0]);
}

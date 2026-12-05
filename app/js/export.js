import { createLayout } from './layout.js';
import { renderTo } from './renderer.js';
import { saveImageBlob, saveToFolder, sanitizeName } from './platform.js';

export function buildLayout(state, metrics) {
  return createLayout(state, metrics);
}

export function suggestName(state, format = 'png') {
  const title = sanitizeName(state.content.title || '诗笺', '诗笺');
  const author = state.content.author
    ? '_' + sanitizeName(state.content.author.replace(/[·\s]+/g, ''), '')
    : '';
  return `${title}${author}.${format === 'jpg' ? 'jpg' : 'png'}`;
}

export async function renderBlob(state, metrics, format = 'png') {
  const layout = createLayout(state, metrics);
  const canvas = document.createElement('canvas');
  renderTo(canvas, state, layout, 1, metrics);

  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('图片编码失败'))),
      mime,
      format === 'jpg' ? state.export.quality : undefined,
    );
  });
  return { blob, layout, name: suggestName(state, format) };
}

export async function saveSingle(state, metrics) {
  const format = state.export.format || 'png';
  const { blob, layout, name } = await renderBlob(state, metrics, format);
  const savedPath = await saveImageBlob(blob, name, format);
  return { savedPath, name, blob, layout };
}

export async function copyImage(state, metrics) {
  const { blob } = await renderBlob(state, metrics, 'png');
  if (!navigator.clipboard || !window.ClipboardItem) {
    throw new Error('当前环境不支持剪贴板图片');
  }
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

const BATCH_PUNCT = /[，。、；：！？,.;:!?]/;

function looksLikeAuthor(line) {
  const text = line.trim();
  if (!text || text.length > 16 || BATCH_PUNCT.test(text)) return false;
  if (/[·\s]/.test(text)) return true;
  if (/^(唐|宋|元|明|清|近代|现代|当代|汉|魏|晋|隋|南北朝)/.test(text)) return true;
  return text.length <= 4;
}

export function parseBatch(text) {
  const blocks = String(text || '')
    .split(/^\s*---+\s*$/m)
    .map((s) => s.replace(/\r\n?/g, '\n').trim())
    .filter(Boolean);

  return blocks.map((block) => {
    const lines = block.split('\n').map((l) => l.trimEnd());
    const title = (lines.shift() || '无题').trim();
    let author = '';
    if (lines.length && looksLikeAuthor(lines[0])) {
      author = lines.shift().trim();
    }
    return { title, author, body: lines.join('\n').trim(), signature: '' };
  });
}

export function validateBatch(poems) {
  if (!poems.length) return '没有解析到诗文，请用 --- 分隔每一首。';
  if (poems.length > 50) return '一次最多导出 50 首。';
  const bad = poems.findIndex((p) => !p.body.trim());
  if (bad >= 0) return `第 ${bad + 1} 首没有正文。`;
  return null;
}

export async function exportBatch(state, metrics, poems, folder, onProgress) {
  const format = state.export.format || 'png';
  const results = [];
  for (let i = 0; i < poems.length; i++) {
    const poem = poems[i];
    const next = JSON.parse(JSON.stringify(state));
    next.content = {
      title: poem.title,
      author: poem.author,
      body: poem.body,
      signature: poem.signature || '',
    };
    const { blob, name } = await renderBlob(next, metrics, format);
    const saved = await saveToFolder(folder, name, blob);
    results.push({ title: poem.title, name, path: saved });
    onProgress?.(i + 1, poems.length, poem.title);
    await new Promise((r) => setTimeout(r, 0));
  }
  return results;
}

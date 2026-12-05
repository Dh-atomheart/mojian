import { PUNCT_CHARS, isCjkPunct } from './punct.js';

const CAL_SIZE = 96;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export async function fetchWithProgress(url, onProgress) {
  const res = await fetch(url, { cache: 'force-cache' });
  if (!res.ok) throw new Error(`字体加载失败（HTTP ${res.status}）`);
  const total = Number(res.headers.get('content-length')) || 0;

  if (!res.body) {
    const buf = await res.arrayBuffer();
    onProgress?.(1);
    return buf;
  }

  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress?.(total ? Math.min(0.985, received / total) : 0);
  }
  const out = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  onProgress?.(1);
  return out.buffer;
}

export async function registerFont(buffer, family) {
  const face = new FontFace(family, buffer);
  await face.load();
  document.fonts.add(face);
  return face;
}

function calibrate(family) {
  const canvas = document.createElement('canvas');
  const S = CAL_SIZE;
  canvas.width = S * 4;
  canvas.height = S * 4;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.font = `${S}px "${family}"`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  const ox = S * 2;
  const oy = S * 3;
  const punct = {};
  const w = canvas.width;
  const h = canvas.height;

  for (const ch of PUNCT_CHARS) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#000';
    ctx.fillText(ch, ox, oy);
    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let y = 0; y < h; y++) {
      const row = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (data[row + x * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (minX === Infinity) continue;
    punct[ch] = {
      cx: ((minX + maxX + 1) / 2 - ox) / S,
      cyUp: (oy - (minY + maxY + 1) / 2) / S,
      w: (maxX - minX + 1) / S,
      h: (maxY - minY + 1) / S,
    };
  }
  return punct;
}

export async function buildFontContext(family, label) {
  await document.fonts.load(`100px "${family}"`);
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `1000px "${family}"`;
  const box = measure.measureText('国');
  const ascentEm = clamp((box.fontBoundingBoxAscent || 845) / 1000, 0.72, 0.94);
  const descentEm = clamp((box.fontBoundingBoxDescent || 155) / 1000, 0.05, 0.28);

  const advanceCtx = document.createElement('canvas').getContext('2d');
  advanceCtx.font = `1000px "${family}"`;
  const advCache = new Map();

  function advance(ch) {
    if (ch === '\u3000') return 1;
    if (ch === ' ') return 0.5;
    if (isCjkPunct(ch)) return 1;
    if (advCache.has(ch)) return advCache.get(ch);
    let value;
    const cp = ch.codePointAt(0);
    if (cp < 128) {
      value = advanceCtx.measureText(ch).width / 1000;
      if (!value || !Number.isFinite(value)) value = 0.5;
    } else {
      value = 1;
    }
    advCache.set(ch, value);
    return value;
  }

  const widthCtx = document.createElement('canvas').getContext('2d');
  function textWidth(text, size) {
    widthCtx.font = `${size}px "${family}"`;
    return widthCtx.measureText(text).width;
  }

  return {
    family,
    label: label || family,
    ascentEm,
    descentEm,
    punct: calibrate(family),
    advance,
    textWidth,
  };
}

export async function loadBuiltin(onProgress) {
  const buffer = await fetchWithProgress('font/Huiwen.otf', onProgress);
  await registerFont(buffer, 'MojianHuiwen');
  return buildFontContext('MojianHuiwen', '匯文明朝體');
}

let customSeq = 0;

export async function loadCustom(buffer, name) {
  const family = `MojianCustom${++customSeq}`;
  await registerFont(buffer, family);
  const context = await buildFontContext(family, name);
  return context;
}

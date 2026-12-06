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

/**
 * 读取字体 cmap，判断某个码位是否真的有字形。
 * 竖排呈现形（﹁﹂︵︶︽︾…）不是每个字体都有，缺字就得退回旋转。
 */
function parseCmap(buffer) {
  try {
    const view = new DataView(buffer);
    const numTables = view.getUint16(4);
    let cmapOff = -1;
    for (let i = 0; i < numTables; i++) {
      const o = 12 + i * 16;
      const tag = String.fromCharCode(
        view.getUint8(o), view.getUint8(o + 1), view.getUint8(o + 2), view.getUint8(o + 3),
      );
      if (tag === 'cmap') {
        cmapOff = view.getUint32(o + 8);
        break;
      }
    }
    if (cmapOff < 0) return null;

    const set = new Set();
    const count = view.getUint16(cmapOff + 2);
    for (let i = 0; i < count; i++) {
      const rec = cmapOff + 4 + i * 8;
      const sub = cmapOff + view.getUint32(rec + 4);
      if (sub + 4 > view.byteLength) continue;
      const fmt = view.getUint16(sub);

      if (fmt === 4) {
        const segX2 = view.getUint16(sub + 6);
        const segs = segX2 / 2;
        const endO = sub + 14;
        const startO = endO + segX2 + 2;
        const deltaO = startO + segX2;
        const rangeO = deltaO + segX2;
        for (let s = 0; s < segs; s++) {
          const end = view.getUint16(endO + s * 2);
          const start = view.getUint16(startO + s * 2);
          const delta = view.getInt16(deltaO + s * 2);
          const ro = view.getUint16(rangeO + s * 2);
          if (start === 0xffff) continue;
          for (let cp = start; cp <= end && cp !== 0x10000; cp++) {
            let glyph;
            if (ro === 0) {
              glyph = (cp + delta) & 0xffff;
            } else {
              const at = rangeO + s * 2 + ro + (cp - start) * 2;
              if (at + 1 >= view.byteLength) break;
              glyph = view.getUint16(at);
              if (glyph) glyph = (glyph + delta) & 0xffff;
            }
            if (glyph) set.add(cp);
          }
        }
      } else if (fmt === 12) {
        const groups = view.getUint32(sub + 12);
        for (let g = 0; g < groups; g++) {
          const at = sub + 16 + g * 12;
          if (at + 12 > view.byteLength) break;
          const start = view.getUint32(at);
          const end = view.getUint32(at + 4);
          const glyph0 = view.getUint32(at + 8);
          for (let cp = start; cp <= end; cp++) {
            if (glyph0 + (cp - start)) set.add(cp);
          }
        }
      }
    }
    return set;
  } catch {
    return null;
  }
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

export async function buildFontContext(family, label, buffer) {
  await document.fonts.load(`100px "${family}"`);
  const cmap = buffer ? parseCmap(buffer) : null;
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
    hasGlyph(ch) {
      if (!cmap) return false;
      const cp = ch.codePointAt(0);
      return cmap.has(cp);
    },
  };
}

export async function loadBuiltin(onProgress) {
  const buffer = await fetchWithProgress('font/Huiwen.otf', onProgress);
  await registerFont(buffer, 'MojianHuiwen');
  return buildFontContext('MojianHuiwen', '匯文明朝體', buffer);
}

let customSeq = 0;

export async function loadCustom(buffer, name) {
  const family = `MojianCustom${++customSeq}`;
  await registerFont(buffer, family);
  const context = await buildFontContext(family, name, buffer);
  return context;
}

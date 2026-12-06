const cache = new Map();
const tileCache = new Map();
const MAX_CACHE = 5;
const MAX_TILE_CACHE = 8;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return { r: 246, g: 241, b: 230 };
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function luminance({ r, g, b }) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function noiseTile(seed, light) {
  const key = `${seed}:${light ? 'l' : 'd'}`;
  if (tileCache.has(key)) return tileCache.get(key);
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const rnd = mulberry32(seed);
  const color = light ? [255, 252, 244] : [74, 58, 40];
  for (let i = 0; i < size * size; i++) {
    const v = rnd();
    const a = Math.pow(v, 4) * 255;
    const p = i * 4;
    img.data[p] = color[0];
    img.data[p + 1] = color[1];
    img.data[p + 2] = color[2];
    img.data[p + 3] = a;
  }
  ctx.putImageData(img, 0, 0);
  if (tileCache.size >= MAX_TILE_CACHE) {
    tileCache.delete(tileCache.keys().next().value);
  }
  tileCache.set(key, canvas);
  return canvas;
}

export function paperKey(state, w, h) {
  const p = state.paper;
  return [w, h, p.color, p.texture, p.stains, p.vignette, p.seed].join('|');
}

export function getPaper(state, w, h) {
  const key = paperKey(state, w, h);
  if (cache.has(key)) return cache.get(key);

  const p = state.paper;
  const base = hexToRgb(p.color);
  const dark = luminance(base) < 0.36;
  const short = Math.min(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = p.color;
  ctx.fillRect(0, 0, w, h);

  // 柔和的光照
  const lightGrad = ctx.createRadialGradient(w * 0.34, h * 0.22, short * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.92);
  lightGrad.addColorStop(0, dark ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.10)');
  lightGrad.addColorStop(0.55, 'rgba(255,255,255,0.015)');
  lightGrad.addColorStop(1, 'rgba(0,0,0,0.03)');
  ctx.fillStyle = lightGrad;
  ctx.fillRect(0, 0, w, h);

  const texture = Math.max(0, Math.min(1, p.texture));
  const grainScale = short / 1200;
  if (texture > 0.001) {
    const tile = noiseTile(p.seed, dark);
    const pattern = ctx.createPattern(tile, 'repeat');
    if (pattern) {
      try { pattern.setTransform(new DOMMatrix([grainScale, 0, 0, grainScale, 0, 0])); } catch { /* ignore */ }
      ctx.save();
      ctx.globalCompositeOperation = dark ? 'screen' : 'multiply';
      ctx.globalAlpha = texture * (dark ? 0.5 : 0.55);
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    if (!dark) {
      const tile2 = noiseTile(p.seed + 17, true);
      const pattern2 = ctx.createPattern(tile2, 'repeat');
      if (pattern2) {
        try { pattern2.setTransform(new DOMMatrix([grainScale, 0, 0, grainScale, 0, 0])); } catch { /* ignore */ }
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = texture * 0.22;
        ctx.fillStyle = pattern2;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }
  }

  // 纸纤维
  const fibers = Math.round(Math.min(140, Math.max(28, (w * h) / 26000)));
  const rnd = mulberry32(p.seed + 91);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < fibers; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const len = short * (0.015 + rnd() * 0.07);
    const angle = (rnd() - 0.5) * 0.7 + (rnd() > 0.75 ? Math.PI / 2 : 0);
    const cx = x + Math.cos(angle) * len * 0.5 + (rnd() - 0.5) * len * 0.6;
    const cy = y + Math.sin(angle) * len * 0.5 + (rnd() - 0.5) * len * 0.6;
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;
    ctx.strokeStyle = dark
      ? `rgba(255,252,244,${0.018 + rnd() * 0.03})`
      : `rgba(120,96,62,${0.02 + rnd() * 0.035})`;
    ctx.lineWidth = Math.max(0.4, short * 0.0006 * (0.5 + rnd()));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
  }
  ctx.restore();

  // 做旧斑驳
  const stains = Math.max(0, Math.min(1, p.stains));
  if (stains > 0.001) {
    const srnd = mulberry32(p.seed + 333);
    const count = 3 + Math.round(stains * 5);
    ctx.save();
    ctx.globalCompositeOperation = dark ? 'screen' : 'multiply';
    for (let i = 0; i < count; i++) {
      const x = srnd() * w;
      const y = srnd() * h;
      const r = short * (0.10 + srnd() * 0.35);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const a = stains * (0.02 + srnd() * 0.035);
      g.addColorStop(0, dark ? `rgba(210,190,150,${a})` : `rgba(130,98,58,${a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // 暗角
  const vig = Math.max(0, Math.min(1, p.vignette));
  if (vig > 0.001) {
    const g = ctx.createRadialGradient(
      w / 2, h / 2, short * 0.22,
      w / 2, h / 2, Math.max(w, h) * 0.72,
    );
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, dark ? `rgba(0,0,0,${vig * 0.62})` : `rgba(54,40,24,${vig * 0.5})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  if (cache.size >= MAX_CACHE) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  cache.set(key, canvas);
  return canvas;
}

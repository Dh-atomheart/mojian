// 自定义背景图：适配计算与绘制。
// 图片本身由 main.js 载入后经 setBackdropImage 放进运行时，state 只存元数据，
// 这样 localStorage 不会被图片数据撑爆（图片持久化见 backdrop-store.js）。

const FIT_MODES = ['cover', 'contain', 'stretch', 'tile'];

let image = null;

export function setBackdropImage(img) {
  image = img || null;
}

export function getBackdropImage() {
  return image;
}

export function normalizeFit(fit) {
  return FIT_MODES.includes(fit) ? fit : 'cover';
}

export function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/**
 * 计算图片在画框内的落点（cover / contain / stretch）。
 * 平铺模式不在这里计算，见 drawBackdrop。
 */
export function fitRect(imgW, imgH, boxW, boxH, fit = 'cover') {
  const empty = { x: 0, y: 0, w: 0, h: 0 };
  if (!(imgW > 0) || !(imgH > 0) || !(boxW > 0) || !(boxH > 0)) return empty;

  if (fit === 'stretch') return { x: 0, y: 0, w: boxW, h: boxH };

  const scale = fit === 'contain'
    ? Math.min(boxW / imgW, boxH / imgH)
    : Math.max(boxW / imgW, boxH / imgH);

  const w = imgW * scale;
  const h = imgH * scale;
  return { x: (boxW - w) / 2, y: (boxH - h) / 2, w, h };
}

function imageSize(img) {
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  return { w, h };
}

function drawTiled(ctx, img, w, h, alpha) {
  const iw = img.naturalWidth || img.width || 0;
  const ih = img.naturalHeight || img.height || 0;
  if (!iw || !ih) return;

  // 小图按原尺寸平铺；大图先缩到能放进画框，避免一张照片被切成几十块。
  const scale = Math.min(1, w / iw, h / ih);
  const tw = iw * scale;
  const th = ih * scale;

  ctx.globalAlpha = alpha;
  const pattern = ctx.createPattern(img, 'repeat');
  if (pattern) {
    try {
      pattern.setTransform(new DOMMatrix([scale, 0, 0, scale, (w - tw) / 2, (h - th) / 2]));
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
      return;
    } catch {
      /* 老 WebView 不支持 DOMMatrix 时退回逐块绘制 */
    }
  }

  const startX = ((w - tw) / 2) % tw;
  const startY = ((h - th) / 2) % th;
  for (let y = startY; y < h; y += th) {
    for (let x = startX; x < w; x += tw) {
      ctx.drawImage(img, x, y, tw, th);
    }
  }
}

/**
 * 把运行时背景图画到画布上，再叠纸色蒙版与暗角。
 * 返回是否真的画了内容（没有图片或图片不可用时为 false）。
 */
export function drawBackdrop(ctx, state, w, h) {
  if (!image || !(w > 0) || !(h > 0)) return false;
  const size = imageSize(image);
  if (!size.w || !size.h) return false;

  const backdrop = (state.paper && state.paper.backdrop) || {};
  const alpha = clamp01(backdrop.opacity ?? 1);
  if (alpha <= 0.001) return false;

  const fit = normalizeFit(backdrop.fit);
  ctx.save();
  if (fit === 'tile') {
    drawTiled(ctx, image, w, h, alpha);
  } else {
    const rect = fitRect(size.w, size.h, w, h, fit);
    if (rect.w > 0 && rect.h > 0) {
      ctx.globalAlpha = alpha;
      ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h);
    }
  }
  ctx.restore();

  // 纸色蒙版：让任意底图都往当前纸色上靠，墨色文字更容易压住画面。
  const wash = clamp01(backdrop.wash ?? 0);
  if (wash > 0.001) {
    ctx.save();
    ctx.globalAlpha = wash;
    ctx.fillStyle = (state.paper && state.paper.color) || '#f6f1e6';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 底图会盖住纸面自带的暗角，所以在这层之上补一次。
  const vig = clamp01(state.paper && state.paper.vignette);
  if (vig > 0.001) {
    const short = Math.min(w, h);
    const g = ctx.createRadialGradient(
      w / 2, h / 2, short * 0.22,
      w / 2, h / 2, Math.max(w, h) * 0.72,
    );
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${vig * 0.5 * alpha})`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  return true;
}

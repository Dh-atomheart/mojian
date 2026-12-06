import { getPaper } from './paper.js';
import { drawBackdrop } from './backdrop.js';

function fontOf(size, family) {
  return `${size}px "${family}"`;
}

function snappedRect(rect, scale, widthPx) {
  const off = widthPx % 2 ? 0.5 : 0;
  const x0 = Math.round(rect.x * scale) + off;
  const y0 = Math.round(rect.y * scale) + off;
  const x1 = Math.round((rect.x + rect.w) * scale) + off;
  const y1 = Math.round((rect.y + rect.h) * scale) + off;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * 线框、界格都按「设备像素」对齐绘制，避免小数坐标导致同一条线时而 1px、时而 2px。
 */
function drawGrid(ctx, state, layout, scale) {
  if (!layout.gridLines.length) return;
  const baseWidth = Math.max(1, layout.width * 0.0011);
  const lineWidth = Math.max(1, Math.round(baseWidth * scale));
  const off = lineWidth % 2 ? 0.5 : 0;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.strokeStyle = state.ink.color;
  ctx.globalAlpha = state.frame.gridOpacity;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (const line of layout.gridLines) {
    if (Math.abs(line.x1 - line.x2) < 0.001) {
      const x = Math.round(line.x1 * scale) + off;
      const y1 = Math.round(line.y1 * scale) + off;
      const y2 = Math.round(line.y2 * scale) + off;
      ctx.moveTo(x, y1);
      ctx.lineTo(x, y2);
    } else {
      const y = Math.round(line.y1 * scale) + off;
      const x1 = Math.round(line.x1 * scale) + off;
      const x2 = Math.round(line.x2 * scale) + off;
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawFrame(ctx, state, layout, scale) {
  if (layout.frameRects.length) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.strokeStyle = state.frame.color || state.ink.color;
    ctx.globalAlpha = state.frame.color ? 0.82 : 0.46;
    for (const rect of layout.frameRects) {
      const lineWidth = Math.max(1, Math.round(rect.lineWidth * scale));
      const r = snappedRect(rect, scale, lineWidth);
      ctx.lineWidth = lineWidth;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }
    ctx.restore();
  }

  if (state.frame.corners) {
    const baseRect = layout.frameRects[0] || {
      x: layout.content.x, y: layout.content.y, w: layout.content.w, h: layout.content.h,
    };
    const baseWidth = Math.max(1, layout.width * 0.0013);
    const lineWidth = Math.max(1, Math.round(baseWidth * scale));
    const r = snappedRect(baseRect, scale, lineWidth);
    const len = Math.max(4, Math.round(Math.min(baseRect.w, baseRect.h) * 0.028 * scale));

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.strokeStyle = state.frame.color || state.ink.color;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    const x0 = r.x;
    const y0 = r.y;
    const x1 = r.x + r.w;
    const y1 = r.y + r.h;
    ctx.moveTo(x0, y0 + len); ctx.lineTo(x0, y0); ctx.lineTo(x0 + len, y0);
    ctx.moveTo(x1 - len, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + len);
    ctx.moveTo(x1, y1 - len); ctx.lineTo(x1, y1); ctx.lineTo(x1 - len, y1);
    ctx.moveTo(x0 + len, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y1 - len);
    ctx.stroke();
    ctx.restore();
  }
}

function drawGlyphs(ctx, state, layout, metrics) {
  ctx.save();
  ctx.fillStyle = state.ink.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  try { ctx.textRendering = 'optimizeLegibility'; } catch { /* ignore */ }
  let lastFontSize = 0;

  for (const g of layout.glyphs) {
    if (g.kind === 'char') {
      if (g.size !== lastFontSize) {
        ctx.font = fontOf(g.size, metrics.family);
        lastFontSize = g.size;
      }
      ctx.fillText(g.ch, g.x, g.cellTop + metrics.ascentEm * g.size);
    } else if (g.kind === 'punct' || g.kind === 'rot') {
      const p = metrics.punct[g.ch];
      if (!p) {
        if (g.size !== lastFontSize) {
          ctx.font = fontOf(g.size, metrics.family);
          lastFontSize = g.size;
        }
        ctx.fillText(g.ch, g.x, g.cellTop + metrics.ascentEm * g.size);
        continue;
      }
      ctx.save();
      ctx.translate(g.x + g.tx * g.size, g.cellTop + g.ty * g.size);
      if (g.kind === 'rot') ctx.rotate(Math.PI / 2);
      ctx.font = fontOf(g.size, metrics.family);
      ctx.fillText(g.ch, -p.cx * g.size, p.cyUp * g.size);
      ctx.restore();
    } else if (g.kind === 'run') {
      ctx.save();
      ctx.translate(g.x + g.size * 0.5, g.cellTop + g.runHeight * 0.5);
      ctx.rotate(Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = fontOf(g.size, metrics.family);
      ctx.fillText(g.text, 0, 0);
      ctx.restore();
    } else if (g.kind === 'run-h') {
      if (g.size !== lastFontSize) {
        ctx.font = fontOf(g.size, metrics.family);
        lastFontSize = g.size;
      }
      ctx.fillText(g.text, g.x, g.cellTop + metrics.ascentEm * g.size);
    } else if (g.kind === 'tcy') {
      // 縦中横：短串压进一个字格，字号按字格宽度反算
      const cellLen = g.cellH || g.size;
      const natural = metrics.textWidth(g.text, g.size) || g.size;
      const scale = Math.min(1, (cellLen * 0.86) / natural);
      const s2 = g.size * scale;
      ctx.save();
      ctx.translate(g.x + g.size * 0.5, g.cellTop + cellLen * 0.5);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = fontOf(s2, metrics.family);
      ctx.fillText(g.text, 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function renderTo(canvas, state, layout, scale, metrics) {
  const w = Math.max(1, Math.round(layout.width * scale));
  const h = Math.max(1, Math.round(layout.height * scale));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const paper = getPaper(state, w, h);
  ctx.drawImage(paper, 0, 0);
  drawBackdrop(ctx, state, w, h);

  ctx.save();
  ctx.scale(scale, scale);
  drawGrid(ctx, state, layout, scale);
  drawFrame(ctx, state, layout, scale);
  drawGlyphs(ctx, state, layout, metrics);
  ctx.restore();

  return canvas;
}

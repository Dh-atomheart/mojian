import {
  splitGraphemes,
  isPunct,
  normalizeQuote,
  targetFor,
  rotateInVertical,
  isNoStart,
  isNoEnd,
} from './punct.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function prep(text, opts) {
  let chars = splitGraphemes(String(text ?? ''));
  if (opts.hide) chars = chars.filter((ch) => !isPunct(ch));
  if (opts.normalize) chars = chars.map(normalizeQuote);
  return chars;
}

function runWidth(metrics, text, size) {
  return metrics.textWidth(text, size);
}

export function createLayout(state, metrics) {
  const W = state.canvas.width;
  const H = state.canvas.height;
  const short = Math.min(W, H);
  const margin = Math.round(short * state.canvas.margin);
  const inset = state.frame.style === 'none' ? 0 : Math.round(short * state.frame.inset);
  const pad = margin + inset;

  const content = {
    x: pad,
    y: pad,
    w: Math.max(20, W - pad * 2),
    h: Math.max(20, H - pad * 2),
  };

  const tracking = state.type.tracking;
  const hidden = state.type.punctuation === 'hide';
  const normalize = state.mode === 'vertical' && state.type.normalizeQuotes;
  const align = state.type.align;
  const colGapEm = state.type.colGap;
  const lineGap = state.type.lineGap;

  const bodyLines = String(state.content.body ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => prep(line.replace(/\s+$/u, ''), { hide: hidden, normalize }));

  const titleChars = prep(String(state.content.title ?? '').trim(), { hide: false, normalize });
  const authorChars = prep(String(state.content.author ?? '').trim(), { hide: false, normalize });
  const sigChars = prep(String(state.content.signature ?? '').trim(), { hide: false, normalize });

  const maxLineChars = Math.max(1, ...bodyLines.map((l) => l.length));

  function glyphFor(ch, x, cellTop, size, mode) {
    const target = targetFor(ch, mode, state.type.punctAlign);
    if (target) {
      return {
        kind: mode === 'vertical' && rotateInVertical(ch) ? 'rot' : 'punct',
        ch,
        x,
        cellTop,
        size,
        tx: target[0],
        ty: target[1],
      };
    }
    return { kind: 'char', ch, x, cellTop, size };
  }

  // ---------------- vertical ----------------
  function buildVertical(size) {
    const glyphs = [];
    const cols = [];
    const tSize = Math.max(11, size * state.type.titleScale);
    const aSize = Math.max(9, size * state.type.authorScale);
    const sSize = Math.max(9, size * state.type.signatureScale);
    const pitch = (sz) => sz * (1 + tracking);
    const maxH = content.h;
    const colGapPx = size * colGapEm;

    function itemsFor(chars, sz) {
      const items = [];
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        if (state.type.digitOrient === 'rotate' && /[A-Za-z0-9]/.test(ch)) {
          let j = i + 1;
          while (j < chars.length && /[A-Za-z0-9]/.test(chars[j])) j++;
          const run = chars.slice(i, j).join('');
          const w = runWidth(metrics, run, sz);
          items.push({ type: 'run', text: run, ch: run[0], h: w + sz * 0.08 });
          i = j - 1;
        } else if (ch === ' ') {
          items.push({ type: 'char', ch, h: sz * 0.5 });
        } else {
          items.push({ type: 'char', ch, h: pitch(sz) });
        }
      }
      return items;
    }

    function wrap(items, maxHeight) {
      const chunks = [];
      let cur = [];
      let h = 0;
      for (const item of items) {
        if (cur.length && h + item.h > maxHeight + 0.01) {
          const last = cur[cur.length - 1];
          const lastCh = last.type === 'char' ? last.ch : '';
          const ch = item.type === 'char' ? item.ch : '';
          const needKeep = (ch && isNoStart(ch)) || (lastCh && isNoEnd(lastCh));
          if (needKeep && cur.length > 1) {
            const moved = cur.pop();
            h -= moved.h;
            chunks.push(cur);
            cur = [moved];
            h = moved.h;
          } else {
            chunks.push(cur);
            cur = [];
            h = 0;
          }
        }
        cur.push(item);
        h += item.h;
      }
      if (cur.length) chunks.push(cur);
      return chunks;
    }

    function addGroup(kind, chunks, sz, innerGap, outerGap) {
      chunks.forEach((chunk, idx) => {
        cols.push({
          kind,
          size: sz,
          items: chunk,
          width: sz,
          height: chunk.reduce((a, it) => a + it.h, 0),
          gapAfter: idx === chunks.length - 1 ? outerGap : innerGap,
          top: 0,
          x: 0,
          blank: chunk.length === 0,
        });
      });
    }

    if (titleChars.length) {
      addGroup('title', wrap(itemsFor(titleChars, tSize), maxH), tSize, size * 0.18, size * 0.85);
    }
    if (authorChars.length) {
      addGroup('author', wrap(itemsFor(authorChars, aSize), maxH), aSize, size * 0.18, size * 1.05);
    }

    let hasBody = false;
    for (const line of bodyLines) {
      if (!line.length) {
        cols.push({
          kind: 'body', size, items: [], width: size, height: size * 0.5,
          gapAfter: colGapPx, top: 0, x: 0, blank: true,
        });
        hasBody = true;
        continue;
      }
      hasBody = true;
      addGroup('body', wrap(itemsFor(line, size), maxH), size, colGapPx, colGapPx);
    }

    if (!hasBody && !titleChars.length && !authorChars.length) {
      cols.push({
        kind: 'body', size, items: [], width: size, height: size, gapAfter: 0,
        top: 0, x: 0, blank: true,
      });
    }

    if (sigChars.length) {
      addGroup('signature', wrap(itemsFor(sigChars, sSize), maxH), sSize, size * 0.18, 0);
      const lastBody = [...cols].reverse().find((c) => c.kind === 'body');
      if (lastBody) lastBody.gapAfter = size * 1.55;
      const lastTitle = [...cols].reverse().find((c) => c.kind === 'title');
      if (lastTitle) lastTitle.gapAfter = size * 0.85;
    }

    if (cols.length) cols[cols.length - 1].gapAfter = 0;

    const bodyCols = cols.filter((c) => c.kind === 'body');
    const bodyH = bodyCols.length ? Math.max(...bodyCols.map((c) => c.height)) : 0;
    const anchorH = bodyH || Math.max(1, ...cols.map((c) => c.height));
    let top0 = content.y + (align === 'center' ? Math.max(0, (content.h - anchorH) / 2) : 0);
    if (top0 < content.y) top0 = content.y;

    for (const c of cols) c.top = top0;
    if (sigChars.length) {
      for (const c of cols) {
        if (c.kind === 'signature') c.top = clamp(top0 + anchorH - c.height, content.y, content.y + content.h);
      }
    }

    const totalW = cols.reduce((a, c) => a + c.width + c.gapAfter, 0);
    let cursor = content.x + (content.w - totalW) / 2;
    if (cursor < content.x) cursor = content.x;
    for (let i = cols.length - 1; i >= 0; i--) {
      cols[i].x = cursor;
      cursor += cols[i].width + (i > 0 ? cols[i - 1].gapAfter : 0);
    }

    let overflow = totalW > content.w + 0.6;
    for (const c of cols) {
      if (c.height > content.h + 0.6) overflow = true;
      if (c.top + c.height > content.y + content.h + 0.6) overflow = true;
      let y = c.top;
      for (const item of c.items) {
        if (item.type === 'char') {
          glyphs.push(glyphFor(item.ch, c.x, y, c.size, 'vertical'));
        } else if (item.type === 'run') {
          glyphs.push({ kind: 'run', text: item.text, x: c.x, cellTop: y, size: c.size, runHeight: item.h });
        }
        y += item.h;
      }
    }

    return { glyphs, cols, totalW, totalH: anchorH, bodyTop: top0, bodyH, overflow };
  }

  // ---------------- horizontal ----------------
  function buildHorizontal(size) {
    const glyphs = [];
    const lines = [];
    const tSize = Math.max(11, size * state.type.titleScale);
    const aSize = Math.max(9, size * state.type.authorScale);
    const sSize = Math.max(9, size * state.type.signatureScale);

    const charW = (ch, sz) => metrics.advance(ch) * sz + tracking * sz;
    const measure = (chars, sz) => chars.reduce((a, ch) => a + charW(ch, sz), 0);

    function wrap(chars, sz) {
      const chunks = [];
      let cur = [];
      let w = 0;
      for (const ch of chars) {
        const cw = charW(ch, sz);
        if (cur.length && w + cw > content.w + 0.01) {
          const last = cur[cur.length - 1];
          if (isNoStart(ch) || isNoEnd(last)) {
            const moved = cur.pop();
            w -= charW(moved, sz);
            chunks.push(cur);
            cur = [moved];
            w = charW(moved, sz);
          } else {
            chunks.push(cur);
            cur = [];
            w = 0;
          }
        }
        cur.push(ch);
        w += cw;
      }
      if (cur.length) chunks.push(cur);
      return chunks;
    }

    const titleChunks = titleChars.length ? wrap(titleChars, tSize) : [];
    titleChunks.forEach((chunk, i) => {
      lines.push({
        kind: 'title', chars: chunk, size: tSize, lineH: tSize * 1.4,
        gapAfter: i === titleChunks.length - 1 ? (authorChars.length ? size * 0.35 : size * 0.95) : 0,
        align: 'center',
      });
    });

    if (authorChars.length) {
      lines.push({
        kind: 'author', chars: authorChars, size: aSize, lineH: aSize * 1.6,
        gapAfter: size * 1.0, align: 'center',
      });
    }

    for (const line of bodyLines) {
      if (!line.length) {
        lines.push({
          kind: 'blank', chars: [], size, lineH: size * lineGap * 0.55, gapAfter: 0, align: 'center',
        });
        continue;
      }
      const chunks = wrap(line, size);
      chunks.forEach((chunk) => {
        lines.push({
          kind: 'body', chars: chunk, size, lineH: size * lineGap, gapAfter: 0, align: 'center',
        });
      });
    }

    if (sigChars.length) {
      if (lines.length) lines[lines.length - 1].gapAfter += size * 1.7;
      lines.push({
        kind: 'signature', chars: sigChars, size: sSize, lineH: sSize * 1.5,
        gapAfter: 0, align: 'right',
      });
    }

    const totalH = lines.reduce((a, l) => a + l.lineH + l.gapAfter, 0);
    let y = content.y + (align === 'center' ? Math.max(0, (content.h - totalH) / 2) : 0);
    if (y < content.y) y = content.y;

    const bodyRects = [];
    let overflow = totalH > content.h + 0.6;

    for (const line of lines) {
      const width = measure(line.chars, line.size);
      let x = content.x + (content.w - width) / 2;
      if (line.align === 'right') x = content.x + content.w - width;
      const cellTop = y + (line.lineH - line.size) / 2;

      if (line.kind === 'body' || line.kind === 'blank') {
        bodyRects.push({ x, y: cellTop, w: Math.max(width, 1), h: line.size });
      }

      for (const ch of line.chars) {
        glyphs.push(glyphFor(ch, x, cellTop, line.size, 'horizontal'));
        x += charW(ch, line.size);
      }
      y += line.lineH + line.gapAfter;
    }

    return { glyphs, lines, totalW: content.w, totalH, bodyRects, overflow };
  }

  // ---------------- choose size ----------------
  const lower = Math.max(9, Math.round(short * 0.018));
  const upperBase = short * 0.14;
  let upper;
  if (state.mode === 'vertical') {
    const heightNeed = Math.max(maxLineChars, titleChars.length * state.type.titleScale);
    upper = Math.min(
      upperBase,
      (content.h * 0.94) / Math.max(1, heightNeed),
      (content.w * 0.9) / Math.max(3, bodyLines.length + 3),
    );
  } else {
    upper = Math.min(
      upperBase,
      (content.w * 0.92) / Math.max(1, maxLineChars),
      (content.h * 0.92) / Math.max(2, bodyLines.length * lineGap + 2),
    );
  }
  upper = Math.max(lower, Math.round(upper));

  let chosen = null;
  const build = state.mode === 'vertical' ? buildVertical : buildHorizontal;

  if (state.type.autoSize) {
    let s = upper;
    for (let guard = 0; guard < 160 && s >= lower; guard++) {
      const res = build(s);
      if (!res.overflow) {
        chosen = { size: s, res };
        break;
      }
      s *= 0.97;
    }
    if (!chosen) {
      chosen = { size: lower, res: build(lower) };
    }
  } else {
    const manualMax = Math.max(upper * 1.6, Math.min(short * 0.3, 420));
    const manual = clamp(Number(state.type.size) || upper, lower, manualMax);
    let res = build(manual);
    if (res.overflow && state.type.autoFit) {
      let s = manual * 0.97;
      for (let guard = 0; guard < 120 && s >= lower; guard++) {
        const attempt = build(s);
        if (!attempt.overflow) {
          res = attempt;
          chosen = { size: s, res: attempt };
          break;
        }
        s *= 0.97;
      }
      if (!chosen) chosen = { size: lower, res: build(lower) };
    } else {
      chosen = { size: manual, res };
    }
  }

  const { size, res } = chosen;
  const overflow = res.overflow;

  // ---------------- frame / grid ----------------
  const frameRects = [];
  const frameLine = Math.max(1, short * 0.0015 * state.frame.width);
  if (state.frame.style !== 'none') {
    frameRects.push({
      x: margin, y: margin, w: W - margin * 2, h: H - margin * 2, lineWidth: frameLine,
    });
    if (state.frame.style === 'double') {
      const gap = Math.max(4, short * 0.0065);
      frameRects.push({
        x: margin + gap,
        y: margin + gap,
        w: W - (margin + gap) * 2,
        h: H - (margin + gap) * 2,
        lineWidth: Math.max(0.75, frameLine * 0.55),
      });
    }
  }

  const gridLines = [];
  let bodyRect = null;
  let gridRect = null;

  if (state.frame.grid !== 'none') {
    if (state.mode === 'vertical') {
      const bodyCols = res.cols.filter((c) => c.kind === 'body');
      if (bodyCols.length) {
        const left = Math.min(...bodyCols.map((c) => c.x));
        const right = Math.max(...bodyCols.map((c) => c.x + c.width));
        const top = res.bodyTop;
        const bottom = res.bodyTop + res.bodyH;
        bodyRect = { x: left, y: top, w: right - left, h: res.bodyH };
        gridRect = bodyRect;

        const xs = new Set(bodyCols.map((c) => Math.round(c.x * 10) / 10));
        xs.add(Math.round(right * 10) / 10);
        for (const x of xs) {
          gridLines.push({ x1: x, y1: top, x2: x, y2: bottom });
        }
        if (state.frame.grid === 'columns+edges') {
          gridLines.push({ x1: left, y1: top, x2: right, y2: top });
          gridLines.push({ x1: left, y1: bottom, x2: right, y2: bottom });
        }
      }
    } else {
      const rects = res.bodyRects;
      if (rects.length) {
        const left = Math.min(...rects.map((r) => r.x));
        const right = Math.max(...rects.map((r) => r.x + r.w));
        const top = Math.min(...rects.map((r) => r.y));
        const bottom = Math.max(...rects.map((r) => r.y + r.h));
        bodyRect = { x: left, y: top, w: right - left, h: bottom - top };
        gridRect = bodyRect;
        for (const r of rects) {
          const y = r.y + r.h * 0.86;
          gridLines.push({ x1: left, y1: y, x2: right, y2: y });
        }
        if (state.frame.grid === 'columns+edges') {
          gridLines.push({ x1: left, y1: top, x2: right, y2: top });
          gridLines.push({ x1: left, y1: bottom, x2: right, y2: bottom });
        }
      }
    }
  }

  const warnings = [];
  if (overflow) warnings.push('内容较长，已缩至最小字号仍超出画布，请减少文字或加大画幅。');

  return {
    width: W,
    height: H,
    mode: state.mode,
    content,
    glyphs: res.glyphs,
    columns: state.mode === 'vertical' ? res.cols : undefined,
    lines: state.mode === 'horizontal' ? res.lines : undefined,
    gridLines,
    gridRect,
    frameRects,
    bodyRect,
    fit: {
      size,
      auto: state.type.autoSize,
      overflow,
      titleSize: Math.max(11, size * state.type.titleScale),
      columns: state.mode === 'vertical' ? (res.cols ? res.cols.length : 0) : (res.lines ? res.lines.length : 0),
    },
    warnings,
  };
}

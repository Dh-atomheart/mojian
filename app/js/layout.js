import {
  splitGraphemes,
  isPunct,
  normalizeQuote,
  targetFor,
  rotateInVertical,
  isNoStart,
  isNoEnd,
  punctKind,
  inkPadding,
  verticalForm,
} from './punct.js';
import { splitClauses } from './linebreak.js';

const EPS = 0.01;
const ZERO_PAD = { head: 0, tail: 0 };

/** 相邻标点挤压后，两团墨迹之间保留的空隙（em）。 */
const PAIR_GAP = 0.1;

/** 中西混排的默认间距（em）：clreq 的 1/4 em。 */
const CJK_LATIN = 0.25;

const LATIN = /[0-9A-Za-z]/;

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

/**
 * 从 i 开始吞掉一个不可拆的拉丁/数字串（含小数点、百分号等），
 * 对应 clreq「数字与百分号、正负号、货币符号不可拆行」。
 */
function latinRunEnd(chars, i) {
  let j = i;
  while (j < chars.length) {
    const ch = chars[j];
    if (LATIN.test(ch)) { j++; continue; }
    const prevDigit = j > i && /[0-9]/.test(chars[j - 1]);
    const nextDigit = j + 1 < chars.length && /[0-9]/.test(chars[j + 1]);
    if ((ch === '.' || ch === ',') && prevDigit && nextDigit) { j++; continue; }
    if ((ch === '%' || ch === '‰' || ch === '℃' || ch === '°') && prevDigit) { j++; continue; }
    break;
  }
  return j;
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

  const vertical = state.mode === 'vertical';
  const tracking = state.type.tracking;
  const hidden = state.type.punctuation === 'hide';
  const normalize = vertical && state.type.normalizeQuotes;
  const align = state.type.align;
  const colGapEm = state.type.colGap;
  const lineGap = state.type.lineGap;
  const punctAlign = state.type.punctAlign;
  const squeeze = state.type.squeeze || 'adjacent';
  const hanging = !!state.type.hanging;
  const columnBreak = state.type.columnBreak === 'hard' ? 'line' : (state.type.columnBreak || 'clause');
  const useClauses = vertical && columnBreak !== 'line';
  const latinSpace = state.type.latinSpace !== false;
  const digitOrient = state.type.digitOrient || 'rotate';

  const bodyLines = String(state.content.body ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => prep(line.replace(/\s+$/u, ''), { hide: hidden, normalize }));

  const titleChars = prep(String(state.content.title ?? '').trim(), { hide: false, normalize });
  const authorChars = prep(String(state.content.author ?? '').trim(), { hide: false, normalize });
  const sigChars = prep(String(state.content.signature ?? '').trim(), { hide: false, normalize });

  /* ---------------- 标题分组：词牌与题在间隔号处断开 ---------------- */
  function titleUnits() {
    if (!titleChars.length) return [];
    if (!vertical) return [titleChars];
    const dot = titleChars.indexOf('·');
    if (dot > 0 && dot < titleChars.length - 1) {
      return [titleChars.slice(0, dot + 1), titleChars.slice(dot + 1)];
    }
    return [titleChars];
  }

  /* ---------------- 正文分组：按句读断列 ---------------- */
  const bodyClauses = bodyLines.map((line) => (
    useClauses && line.length ? splitClauses(line) : [line]
  ));
  const titleGroups = titleUnits();

  /* ---------------- 字号上限所需的「最长一句」 ---------------- */
  let heightNeed = 1;
  for (const clauses of bodyClauses) {
    for (const clause of clauses) heightNeed = Math.max(heightNeed, clause.length);
  }
  for (const group of titleGroups) {
    heightNeed = Math.max(heightNeed, group.length * state.type.titleScale);
  }
  heightNeed = Math.max(heightNeed, authorChars.length * state.type.authorScale);
  heightNeed = Math.max(heightNeed, sigChars.length * state.type.signatureScale);

  const maxLineChars = Math.max(1, ...bodyLines.map((l) => l.length));
  // 乐观估计：先按「每行一列」算列数，二分自己会收紧
  const columnEstimate = Math.max(3, bodyLines.length + titleGroups.length + 1);

  /** 一行正文的条目：句界处打上可断点，其余位置不可断。 */
  function bodyItems(line, s) {
    const items = [];
    const clauses = useClauses ? splitClauses(line) : [line];
    clauses.forEach((clause, idx) => {
      const own = verticalItems(clause, s);
      if (idx > 0 && own.length) own[0].breakBefore = true;
      for (const item of own) items.push(item);
    });
    return items;
  }

  /* ---------------- 字格内标点 ---------------- */
  function verticalGlyph(ch, x, cellTop, size) {
    const vform = verticalForm(ch);
    if (vform && metrics.hasGlyph && metrics.hasGlyph(vform)) {
      return { kind: 'char', ch: vform, x, cellTop, size };
    }
    const target = targetFor(ch, 'vertical', punctAlign);
    if (target) {
      return {
        kind: rotateInVertical(ch) ? 'rot' : 'punct',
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

  function horizontalGlyph(ch, x, cellTop, size) {
    const target = targetFor(ch, 'horizontal', punctAlign);
    if (target) {
      return { kind: 'punct', ch, x, cellTop, size, tx: target[0], ty: target[1] };
    }
    return { kind: 'char', ch, x, cellTop, size };
  }

  /* ---------------- 条目化：字形 + advance + 可压留白 ---------------- */
  /**
   * 标点可压留白直接由「目标落点 + 实测墨迹尺寸」算出，而不是查静态表：
   * 同一条规则在任意字体上都成立（luatex-cn 的字面锚定同理）。
   */
  function padsFor(ch, mode) {
    const kind = punctKind(ch);
    if (!kind) return ZERO_PAD;
    const target = targetFor(ch, mode, punctAlign);
    const cal = metrics.punct && metrics.punct[ch];
    if (!target || !cal) return inkPadding(ch, mode, punctAlign);
    const rotated = mode === 'vertical' && rotateInVertical(ch);
    const extent = rotated ? cal.w : (mode === 'vertical' ? cal.h : cal.w);
    const center = mode === 'vertical' ? target[1] : target[0];
    return {
      head: Math.max(0, center - extent / 2),
      tail: Math.max(0, 1 - center - extent / 2),
    };
  }

  function charItem(ch, s) {
    const kind = punctKind(ch);
    const pad = kind ? padsFor(ch, vertical ? 'vertical' : 'horizontal') : ZERO_PAD;
    const adv = vertical
      ? s * (1 + tracking)
      : metrics.advance(ch) * s + tracking * s;
    return {
      type: 'char',
      ch,
      size: s,
      adv,
      baseAdv: adv,
      pad,
      isPunct: !!kind,
      top: 0,
    };
  }

  function verticalItems(chars, s) {
    const items = [];
    const pitch = s * (1 + tracking);
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === ' ' || ch === '\u3000') {
        items.push({
          type: 'char', ch: ' ', size: s, adv: s * 0.5, baseAdv: s * 0.5, pad: ZERO_PAD, isPunct: false, top: 0,
        });
        continue;
      }
      if (LATIN.test(ch) && digitOrient !== 'upright') {
        const end = latinRunEnd(chars, i);
        const run = chars.slice(i, end).join('');
        const before = i > 0 ? chars[i - 1] : '';
        const after = end < chars.length ? chars[end] : '';
        const leads = latinSpace && before && !LATIN.test(before) && !isPunct(before) ? s * CJK_LATIN : 0;
        const trails = latinSpace && after && !LATIN.test(after) && !isPunct(after) ? s * CJK_LATIN : 0;
        i = end - 1;
        const shortRun = run.length <= 4 && /^[0-9.]+%?$/.test(run);
        if (digitOrient === 'tcy' && shortRun) {
          items.push({
            type: 'tcy', text: run, size: s, adv: pitch + trails, baseAdv: pitch,
            lead: leads, pad: ZERO_PAD, isPunct: false, top: 0, cellLen: pitch,
          });
        } else {
          const w = runWidth(metrics, run, s);
          const adv = w + s * 0.06 + trails;
          items.push({
            type: 'run', text: run, size: s, adv, baseAdv: adv,
            lead: leads, pad: ZERO_PAD, isPunct: false, top: 0,
          });
        }
        continue;
      }
      items.push(charItem(ch, s));
    }
    return items;
  }

  function horizontalItems(chars, s) {
    const items = [];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === ' ') {
        items.push({
          type: 'char', ch, size: s, adv: s * 0.5, baseAdv: s * 0.5, pad: ZERO_PAD, isPunct: false, top: 0,
        });
        continue;
      }
      if (LATIN.test(ch)) {
        const end = latinRunEnd(chars, i);
        const run = chars.slice(i, end).join('');
        i = end - 1;
        let adv = runWidth(metrics, run, s) + tracking * s * run.length;
        let lead = 0;
        if (latinSpace && i - run.length >= 0) {
          const before = chars[i - run.length];
          if (before && !LATIN.test(before) && !isPunct(before)) lead = s * CJK_LATIN;
        }
        let trail = 0;
        if (latinSpace && i + 1 < chars.length) {
          const after = chars[i + 1];
          if (after && !LATIN.test(after) && !isPunct(after)) trail = s * CJK_LATIN;
        }
        adv += trail;
        items.push({
          type: 'run', text: run, size: s, adv, baseAdv: adv, lead, pad: ZERO_PAD, isPunct: false, top: 0,
        });
        continue;
      }
      items.push(charItem(ch, s));
    }
    return items;
  }

  /* ---------------- 流式入列：挤压 → 禁则 → 溢出 ---------------- */
  function columnLength(items, isHanging) {
    if (!items.length) return 0;
    const last = items[items.length - 1];
    if (last.isPunct && isHanging) return last.top;
    if (last.isPunct) {
      // 收尾只算到墨迹末端，列底才不会被标点的字格撑出空洞
      const center = (1 + last.pad.head - last.pad.tail) / 2;
      const extent = 1 - last.pad.head - last.pad.tail;
      return last.top + (center + extent / 2) * last.size;
    }
    return last.top + last.adv;
  }

  function flow(items, maxLen, sz) {
    const chunks = [];
    const queue = items.slice();
    let cur = [];
    let cursor = 0;
    let guard = 0;
    const limit = items.length * 6 + 64;

    while (queue.length) {
      if (++guard > limit) break;
      const item = queue[0];
      const prev = cur.length ? cur[cur.length - 1] : null;

      // 半格档：只有点号（、，。；：）压到半格，墨迹居中；括号、引号、破折号、省略号本来就要占满
      let adv = item.adv;
      let top = cursor + (item.lead || 0);
      const kind = item.isPunct ? punctKind(item.ch) : null;
      const halfable = kind === 'small' || item.ch === '；' || item.ch === '：';
      if (squeeze === 'half' && halfable) {
        adv = sz * 0.5;
        const center = (1 + item.pad.head - item.pad.tail) / 2;
        top = cursor + adv / 2 - center * sz;
      } else if (prev && prev.isPunct && item.isPunct && squeeze !== 'off') {
        // 连续标点：把后一个的墨迹拉到前一个墨迹之后，只留 PAIR_GAP
        const prevInkEnd = prev.top + (1 - prev.pad.tail) * prev.size;
        const want = prevInkEnd + PAIR_GAP * sz;
        const cand = want - item.pad.head * sz;
        if (cand < top) top = cand;
        if (top < cursor - sz * 0.72) top = cursor - sz * 0.72;
      }

      if (cur.length && top + adv > maxLen + EPS) {
        // 先挤进（上面的挤压）仍不行 → 后推出
        let cut = -1;
        for (let k = cur.length - 1; k >= 1; k--) {
          if (cur[k].breakBefore) { cut = k; break; }
        }

        if (item.breakBefore || cut < 0) {
          // 句界就在眼前，或整列都没有句界：退回「带一个字过去」的禁则处理
          const moved = [];
          if (item.isPunct && isNoStart(item.ch) && cur.length > 1) {
            moved.unshift(cur.pop());
            // 带过去的仍是「不可居首」的标点（如 ？——），再往前带一个字
            while (cur.length > 1 && moved[0].type === 'char' && isNoStart(moved[0].ch)) {
              moved.unshift(cur.pop());
            }
          } else if (item.type === 'char' && !item.isPunct && cur.length > 1) {
            const lastCh = cur[cur.length - 1];
            if (lastCh.type === 'char' && isNoEnd(lastCh.ch)) moved.unshift(cur.pop());
          }
          chunks.push({ items: cur, length: columnLength(cur, hanging), end: cursor });
          cur = [];
          cursor = 0;
          for (const m of moved) {
            m.top = 0;
            queue.unshift(m);
          }
          continue;
        }

        // 列内还有句界：整句退到下一列，绝不在句中切断
        const rest = cur.splice(cut);
        chunks.push({ items: cur, length: columnLength(cur, hanging), end: cursor });
        cur = [];
        cursor = 0;
        for (let k = rest.length - 1; k >= 0; k--) queue.unshift(rest[k]);
        continue;
      }

      queue.shift();
      item.top = top;
      item.adv = adv;
      cur.push(item);
      cursor = top + adv;
    }

    if (cur.length) chunks.push({ items: cur, length: columnLength(cur, hanging), end: cursor });
    return chunks;
  }

  /* ---------------- 竖排 ---------------- */
  function buildVertical(sz) {
    const glyphs = [];
    const cols = [];
    const tSize = Math.max(11, sz * state.type.titleScale);
    const aSize = Math.max(9, sz * state.type.authorScale);
    const sSize = Math.max(9, sz * state.type.signatureScale);
    const pitchOf = (s) => s * (1 + tracking);

    // 网格量化：整列只放整数个字格，余量留给留白
    const cells = Math.max(1, Math.floor((content.h + 0.5) / pitchOf(sz)));
    const maxH = cells * pitchOf(sz);
    const colGapPx = sz * colGapEm;

    function addFlow(kind, items, s, innerGap, outerGap) {
      const chunks = flow(items, maxH, s);
      if (!chunks.length) chunks.push({ items: [], length: 0 });
      chunks.forEach((chunk, idx) => {
        cols.push({
          kind,
          size: s,
          items: chunk.items,
          width: s,
          height: chunk.length,
          gapAfter: idx === chunks.length - 1 ? outerGap : innerGap,
          top: 0,
          x: 0,
          blank: chunk.items.length === 0,
        });
      });
    }

    if (titleGroups.length) {
      titleGroups.forEach((group, idx) => {
        const last = idx === titleGroups.length - 1;
        addFlow('title', verticalItems(group, tSize), tSize, sz * 0.2 * 0.5, last ? sz * 0.85 : sz * 0.24);
      });
    }
    if (authorChars.length) {
      addFlow('author', verticalItems(authorChars, aSize), aSize, sz * 0.18, sz * 1.05);
    }

    let hasBody = false;
    bodyLines.forEach((line) => {
      if (!line.length) {
        cols.push({
          kind: 'body', size: sz, items: [], width: sz, height: sz * 0.5,
          gapAfter: colGapPx, top: 0, x: 0, blank: true,
        });
        hasBody = true;
        return;
      }
      hasBody = true;
      addFlow('body', bodyItems(line, sz), sz, colGapPx, colGapPx);
    });

    if (!hasBody && !titleGroups.length && !authorChars.length) {
      cols.push({
        kind: 'body', size: sz, items: [], width: sz, height: sz, gapAfter: 0,
        top: 0, x: 0, blank: true,
      });
    }

    if (sigChars.length) {
      addFlow('signature', verticalItems(sigChars, sSize), sSize, sz * 0.18, 0);
      const lastBody = [...cols].reverse().find((c) => c.kind === 'body');
      if (lastBody) lastBody.gapAfter = sz * 1.55;
      const lastTitle = [...cols].reverse().find((c) => c.kind === 'title');
      if (lastTitle) lastTitle.gapAfter = sz * 0.85;
    }

    if (cols.length) cols[cols.length - 1].gapAfter = 0;

    const bodyCols = cols.filter((c) => c.kind === 'body');
    const bodyH = bodyCols.length ? Math.max(...bodyCols.map((c) => c.height)) : 0;
    const anchorH = bodyH || Math.max(1, ...cols.map((c) => c.height));
    let top0 = content.y + (align === 'center' ? Math.max(0, (content.h - anchorH) / 2) : 0);
    if (top0 < content.y) top0 = content.y;
    top0 = Math.round(top0);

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
      cols[i].x = Math.round(cursor);
      cursor += cols[i].width + (i > 0 ? cols[i - 1].gapAfter : 0);
    }

    let overflow = totalW > content.w + 0.6;
    for (const c of cols) {
      if (c.height > content.h + 0.6) overflow = true;
      for (const item of c.items) {
        const cellTop = c.top + item.top;
        if (item.type === 'char') {
          glyphs.push(verticalGlyph(item.ch, c.x, cellTop, item.size));
        } else if (item.type === 'run') {
          glyphs.push({
            kind: 'run', text: item.text, x: c.x, cellTop, size: item.size, runHeight: item.adv,
          });
        } else if (item.type === 'tcy') {
          glyphs.push({
            kind: 'tcy', text: item.text, x: c.x, cellTop, size: item.size, cellH: item.cellLen || item.adv,
          });
        }
      }
    }

    return { glyphs, cols, totalW, totalH: anchorH, bodyTop: top0, bodyH, overflow };
  }

  /* ---------------- 横排 ---------------- */
  function buildHorizontal(sz) {
    const glyphs = [];
    const lines = [];
    const tSize = Math.max(11, sz * state.type.titleScale);
    const aSize = Math.max(9, sz * state.type.authorScale);
    const sSize = Math.max(9, sz * state.type.signatureScale);
    // 行长取字号整数倍，余量留白
    const maxW = Math.max(sz * 2, Math.floor(content.w / sz) * sz);

    function addLine(kind, items, s, lineH, gapAfter, alignMode) {
      const chunks = flow(items, maxW, s);
      chunks.forEach((chunk, idx) => {
        lines.push({
          kind,
          items: chunk.items,
          size: s,
          width: chunk.length,
          lineH,
          gapAfter: idx === chunks.length - 1 ? gapAfter : 0,
          align: alignMode,
        });
      });
      return chunks.length;
    }

    if (titleGroups.length) {
      // 横排标题不再按词牌分列，合回一行
      const mergedTitle = titleGroups.reduce((a, g) => a.concat(g), []);
      addLine('title', horizontalItems(mergedTitle, tSize), tSize, tSize * 1.4, authorChars.length ? sz * 0.35 : sz * 0.95, 'center');
    }

    if (authorChars.length) {
      addLine('author', horizontalItems(authorChars, aSize), aSize, aSize * 1.6, sz * 1.0, 'center');
    }

    for (const line of bodyLines) {
      if (!line.length) {
        lines.push({
          kind: 'blank', items: [], size: sz, width: 0, lineH: sz * lineGap * 0.55, gapAfter: 0, align: 'center',
        });
        continue;
      }
      addLine('body', horizontalItems(line, sz), sz, sz * lineGap, 0, 'center');
    }

    if (sigChars.length) {
      if (lines.length) lines[lines.length - 1].gapAfter += sz * 0.5;
      addLine('signature', horizontalItems(sigChars, sSize), sSize, sSize * 1.5, 0, 'right');
    }

    const totalH = lines.reduce((a, l) => a + l.lineH + l.gapAfter, 0);
    let y = content.y + (align === 'center' ? Math.max(0, (content.h - totalH) / 2) : 0);
    if (y < content.y) y = content.y;
    y = Math.round(y);

    const bodyRects = [];
    let overflow = totalH > content.h + 0.6;

    for (const line of lines) {
      const width = line.width;
      let x = content.x + (content.w - width) / 2;
      if (line.align === 'right') x = content.x + content.w - width;
      const cellTop = y + (line.lineH - line.size) / 2;

      if (line.kind === 'body' || line.kind === 'blank') {
        bodyRects.push({ x, y: cellTop, w: Math.max(width, 1), h: line.size });
      }

      for (const item of line.items) {
        const gx = x + item.top;
        if (item.type === 'char') {
          glyphs.push(horizontalGlyph(item.ch, gx, cellTop, item.size));
        } else if (item.type === 'run') {
          glyphs.push({
            kind: 'run-h', text: item.text, x: gx, cellTop, size: item.size, runWidth: item.adv,
          });
        }
      }
      y += line.lineH + line.gapAfter;
    }

    return { glyphs, lines, totalW: content.w, totalH, bodyRects, overflow };
  }

  /* ---------------- 字号：二分 + 候选集 ---------------- */
  const lower = Math.max(9, Math.round(short * 0.018));
  const upperBase = short * 0.14;
  let upper;
  if (vertical) {
    upper = Math.min(
      upperBase,
      (content.h * 0.94) / Math.max(1, heightNeed),
      (content.w * 0.9) / columnEstimate,
    );
  } else {
    upper = Math.min(
      upperBase,
      (content.w * 0.92) / Math.max(1, maxLineChars),
      (content.h * 0.92) / Math.max(2, bodyLines.length * lineGap + 2),
    );
  }
  upper = Math.max(lower, Math.round(upper));

  const build = vertical ? buildVertical : buildHorizontal;

  function searchFit(lo, hi) {
    let best = null;
    let a = Math.round(lo);
    let b = Math.round(hi);
    while (a <= b) {
      const mid = Math.floor((a + b) / 2);
      const res = build(mid);
      if (!res.overflow) {
        best = { size: mid, res };
        a = mid + 1;
      } else {
        b = mid - 1;
      }
    }
    if (!best) return { size: Math.round(lo), res: build(Math.round(lo)) };
    // 候选集：二分遇非单调边界时，向上再补验两档
    for (let k = 1; k <= 2; k++) {
      const next = best.size + k;
      if (next > Math.round(hi)) break;
      const res = build(next);
      if (!res.overflow) best = { size: next, res };
    }
    return best;
  }

  let chosen = null;
  if (state.type.autoSize) {
    chosen = searchFit(lower, upper);
  } else {
    const manualMax = Math.max(upper * 1.6, Math.min(short * 0.3, 420));
    const manual = clamp(Number(state.type.size) || upper, lower, manualMax);
    let res = build(manual);
    if (res.overflow && state.type.autoFit) {
      chosen = searchFit(lower, manual);
    } else {
      chosen = { size: manual, res };
    }
  }

  const { size, res } = chosen;
  const overflow = res.overflow;

  /* ---------------- 文本块整体缩放 / 平移 ---------------- */
  // 先在版心内正常排版，再围绕版心中心做一次统一变换：
  // 字号、列宽、行高、界格一起缩放，整块文字可以像一张纸一样拖动。
  const blockScale = clamp(Number(state.type.blockScale) || 1, 0.25, 2);
  const blockOffsetX = clamp(Number(state.type.blockOffsetX) || 0, -0.4, 0.4);
  const blockOffsetY = clamp(Number(state.type.blockOffsetY) || 0, -0.4, 0.4);
  const blockActive = Math.abs(blockScale - 1) > 1e-6 || blockOffsetX !== 0 || blockOffsetY !== 0;

  if (blockActive) {
    const pivotX = content.x + content.w / 2;
    const pivotY = content.y + content.h / 2;
    const shiftX = blockOffsetX * W;
    const shiftY = blockOffsetY * H;
    const tx = (v) => pivotX + (v - pivotX) * blockScale + shiftX;
    const ty = (v) => pivotY + (v - pivotY) * blockScale + shiftY;

    for (const g of res.glyphs) {
      g.x = tx(g.x);
      g.cellTop = ty(g.cellTop);
      g.size *= blockScale;
      if (typeof g.runHeight === 'number') g.runHeight *= blockScale;
      if (typeof g.runWidth === 'number') g.runWidth *= blockScale;
      if (typeof g.cellH === 'number') g.cellH *= blockScale;
    }

    for (const c of res.cols || []) {
      c.x = tx(c.x);
      c.top = ty(c.top);
      c.width *= blockScale;
      c.height *= blockScale;
      c.gapAfter *= blockScale;
      for (const item of c.items || []) {
        item.top *= blockScale;
        item.adv *= blockScale;
        if (typeof item.baseAdv === 'number') item.baseAdv *= blockScale;
        if (typeof item.size === 'number') item.size *= blockScale;
      }
    }

    for (const line of res.lines || []) {
      line.width *= blockScale;
      line.lineH *= blockScale;
      line.size *= blockScale;
      line.gapAfter *= blockScale;
      for (const item of line.items || []) {
        item.top *= blockScale;
        item.adv *= blockScale;
        if (typeof item.size === 'number') item.size *= blockScale;
      }
    }

    for (const rect of res.bodyRects || []) {
      rect.x = tx(rect.x);
      rect.y = ty(rect.y);
      rect.w *= blockScale;
      rect.h *= blockScale;
    }

    if (typeof res.bodyTop === 'number') res.bodyTop = ty(res.bodyTop);
    if (typeof res.bodyH === 'number') res.bodyH *= blockScale;
    if (typeof res.totalW === 'number') res.totalW *= blockScale;
    if (typeof res.totalH === 'number') res.totalH *= blockScale;
  }

  /* ---------------- 线框 / 界格 ---------------- */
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
    if (vertical) {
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

  let blockOverflow = false;
  if (blockActive && res.glyphs.length) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const g of res.glyphs) {
      const w = g.runWidth || g.size;
      const h = g.runHeight || g.cellH || g.size;
      if (g.x < minX) minX = g.x;
      if (g.cellTop < minY) minY = g.cellTop;
      if (g.x + w > maxX) maxX = g.x + w;
      if (g.cellTop + h > maxY) maxY = g.cellTop + h;
    }
    blockOverflow = minX < -0.5 || minY < -0.5 || maxX > W + 0.5 || maxY > H + 0.5;
    if (blockOverflow) warnings.push('文字块超出画布，请拖回或缩小。');
  }

  return {
    width: W,
    height: H,
    mode: state.mode,
    content,
    glyphs: res.glyphs,
    columns: vertical ? res.cols : undefined,
    lines: vertical ? undefined : res.lines,
    gridLines,
    gridRect,
    frameRects,
    bodyRect,
    block: {
      scale: blockScale,
      offsetX: blockOffsetX,
      offsetY: blockOffsetY,
    },
    squeeze,
    fit: {
      size,
      auto: state.type.autoSize,
      overflow,
      blockOverflow,
      titleSize: Math.max(11, size * state.type.titleScale) * blockScale,
      columns: vertical ? (res.cols ? res.cols.length : 0) : (res.lines ? res.lines.length : 0),
    },
    warnings,
  };
}

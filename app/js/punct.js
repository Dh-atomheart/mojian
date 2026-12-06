const SMALL = new Set(Array.from('，。、'));
const TALL = new Set(Array.from('；：！？'));
const OPEN = new Set(Array.from('「『（《【〔〈'));
const CLOSE = new Set(Array.from('」』）》】〕〉'));
const DASH = new Set(Array.from('—…'));
const QUOTE_OPEN = new Set(Array.from('“‘'));
const QUOTE_CLOSE = new Set(Array.from('”’'));
const BOOK = new Set(Array.from('《》【】〈〉'));

const NO_START = new Set(Array.from('，。、；：！？）》」』】〕〉”’·…—'));
const NO_END = new Set(Array.from('（《「『【〔〈“‘'));

const ALL_PUNCT = new Set([
  ...SMALL, ...TALL, ...OPEN, ...CLOSE, ...DASH,
  ...QUOTE_OPEN, ...QUOTE_CLOSE, '·', '～', '~',
]);

export const PUNCT_CHARS = Array.from(ALL_PUNCT);

export function isPunct(ch) {
  return ALL_PUNCT.has(ch);
}

export function isCjkPunct(ch) {
  return isPunct(ch);
}

export function normalizeQuote(ch) {
  if (ch === '“') return '「';
  if (ch === '”') return '」';
  if (ch === '‘') return '『';
  if (ch === '’') return '』';
  return ch;
}

export function punctKind(ch) {
  if (SMALL.has(ch)) return 'small';
  if (TALL.has(ch)) return 'tall';
  if (QUOTE_OPEN.has(ch)) return 'quote-open';
  if (QUOTE_CLOSE.has(ch)) return 'quote-close';
  if (OPEN.has(ch)) return 'open';
  if (CLOSE.has(ch)) return 'close';
  if (DASH.has(ch)) return 'dash';
  if (ch === '·' || ch === '～' || ch === '~') return 'dot';
  return null;
}

export function rotateInVertical(ch) {
  return OPEN.has(ch) || CLOSE.has(ch) || QUOTE_OPEN.has(ch) || QUOTE_CLOSE.has(ch) || DASH.has(ch);
}

/**
 * 返回标点墨迹中心的目标位置（相对字格，x 自左、y 自顶），无特殊要求时返回 null。
 *
 * 竖排的取值来自对系统竖排字体（SimSun / Noto Serif CJK）实测的墨迹位置：
 * 竖排的左开号墨在字格**下侧**、右闭号墨在**上侧**，都朝被引用文字收拢；
 * 若按横排直觉放到上侧/下侧，引号就会离引文越来越远（墨笺 0.2 的老问题）。
 */
export function targetFor(ch, mode, align) {
  const kind = punctKind(ch);
  if (!kind) return null;
  const book = BOOK.has(ch);

  if (mode === 'horizontal') {
    if (kind === 'small') return [0.25, 0.75];
    if (kind === 'tall') {
      if (ch === '；' || ch === '：') return null;
      return [0.5, 0.5];
    }
    if (kind === 'quote-open') return [0.72, 0.28];
    if (kind === 'quote-close') return [0.28, 0.28];
    if (kind === 'open') return [0.72, 0.50];
    if (kind === 'close') return [0.28, 0.50];
    return null;
  }

  // vertical
  if (kind === 'tall') {
    if (ch === '；' || ch === '：') {
      return align === 'right-up' ? [0.70, 0.28] : null;
    }
    return [0.50, 0.50];
  }
  if (book) return [0.50, 0.50];
  if (kind === 'open' || kind === 'quote-open') return [0.50, 0.62];
  if (kind === 'close' || kind === 'quote-close') return [0.50, 0.38];
  if (kind === 'dash') return [0.50, 0.50];
  if (align === 'right-up' && kind === 'small') return [0.75, 0.28];
  return null;
}

export function isNoStart(ch) { return NO_START.has(ch); }
export function isNoEnd(ch) { return NO_END.has(ch); }

/* ---------------- 竖排呈现形（Unicode Vertical Forms） ----------------
 * 竖排时优先使用专门的竖排码位，缺字再退回旋转。
 * 旋转得到的字面框与基线会偏，竖排码位是字体作者按竖排调的，更稳。
 */
export const VERTICAL_FORM = new Map([
  ['「', '﹁'], ['」', '﹂'], ['『', '﹃'], ['』', '﹄'],
  ['（', '︵'], ['）', '︶'], ['《', '︽'], ['》', '︾'],
  ['【', '﹇'], ['】', '﹈'], ['〈', '︿'], ['〉', '﹀'],
  ['—', '︱'], ['…', '︙'],
]);

export function verticalForm(ch) {
  return VERTICAL_FORM.get(ch) || null;
}

/* ---------------- 挤压元数据 ----------------
 * pad 表示「墨迹之外、字格之内」的空白，单位 em，沿文流方向：
 *   head —— 靠前一个字符一侧（竖排为上，横排为左）
 *   tail —— 靠后一个字符一侧（竖排为下，横排为右）
 * 挤压就是吃掉相邻两个字格之间的这两段空白。
 */
export function inkPadding(ch, mode, align) {
  const kind = punctKind(ch);
  if (!kind) return { head: 0, tail: 0 };
  const book = BOOK.has(ch);

  if (mode === 'horizontal') {
    if (kind === 'small') return { head: 0.13, tail: 0.62 }; // 墨在左下
    if (kind === 'tall') return { head: 0.28, tail: 0.28 }; // 居中
    if (kind === 'open') return { head: book ? 0.54 : 0.56, tail: 0.14 };
    if (kind === 'close') return { head: 0.14, tail: book ? 0.54 : 0.56 };
    if (kind === 'quote-open') return { head: 0.5, tail: 0.18 };
    if (kind === 'quote-close') return { head: 0.18, tail: 0.5 };
    return { head: 0, tail: 0 }; // 破折号、省略号本就占满
  }

  const up = align === 'right-up';
  if (kind === 'small') return up ? { head: 0.18, tail: 0.54 } : { head: 0.3, tail: 0.3 };
  if (kind === 'tall') return { head: 0.16, tail: 0.16 };
  if (book) return { head: 0.25, tail: 0.25 };
  if (kind === 'open') return { head: 0.49, tail: 0.24 };
  if (kind === 'close') return { head: 0.24, tail: 0.49 };
  if (kind === 'quote-open') return { head: 0.42, tail: 0.3 };
  if (kind === 'quote-close') return { head: 0.3, tail: 0.42 };
  if (kind === 'dash') return { head: 0.02, tail: 0.02 };
  return { head: 0, tail: 0 };
}

/**
 * 相邻两个标点可压掉的留白（em）：取「前者的尾白」与「后者的头白」之小。
 * 这就是 clreq / luatex-cn 的连续标点缩减，`。」`「！？」「……」都由这一条覆盖。
 */
export function squeezeCut(prev, cur) {
  if (!prev || !cur || !prev.isPunct || !cur.isPunct) return 0;
  return Math.min(prev.pad.tail, cur.pad.head);
}

export function splitGraphemes(text) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const seg = new Intl.Segmenter('zh', { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

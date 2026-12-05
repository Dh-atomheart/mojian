const SMALL = new Set(Array.from('，。、'));
const TALL = new Set(Array.from('；：！？'));
const OPEN = new Set(Array.from('「『（《【〔〈'));
const CLOSE = new Set(Array.from('」』）》】〕〉'));
const DASH = new Set(Array.from('—…'));
const QUOTE_OPEN = new Set(Array.from('“‘'));
const QUOTE_CLOSE = new Set(Array.from('”’'));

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
 */
export function targetFor(ch, mode, align) {
  const kind = punctKind(ch);
  if (!kind) return null;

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
      return align === 'right-up' ? [0.70, 0.30] : null;
    }
    return [0.50, 0.50];
  }
  if (kind === 'open' || kind === 'quote-open') return [0.50, 0.30];
  if (kind === 'close' || kind === 'quote-close') return [0.50, 0.70];
  if (kind === 'dash') return [0.50, 0.50];
  if (align === 'right-up' && kind === 'small') return [0.75, 0.30];
  return null;
}

export function isNoStart(ch) { return NO_START.has(ch); }
export function isNoEnd(ch) { return NO_END.has(ch); }

export function splitGraphemes(text) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const seg = new Intl.Segmenter('zh', { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

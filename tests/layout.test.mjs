import test from 'node:test';
import assert from 'node:assert/strict';
import { createLayout } from '../app/js/layout.js';
import { DEFAULT_STATE, clone, deepMerge } from '../app/js/state.js';

const PUNCT = ['，', '。', '、', '；', '：', '！', '？', '「', '」', '『', '』', '（', '）', '《', '》', '【', '】', '—', '…', '·'];

const metrics = {
  family: 'Test',
  ascentEm: 0.845,
  descentEm: 0.155,
  advance: () => 1,
  textWidth: (text, size) => Array.from(text).length * size,
  punct: Object.fromEntries(PUNCT.map((ch) => [ch, { cx: 0.5, cyUp: 0.35, w: 0.2, h: 0.3 }])),
};

function base(patch = {}) {
  return deepMerge(clone(DEFAULT_STATE), patch);
}

const poem = {
  title: '静夜思',
  author: '唐·李白',
  body: '床前明月光，\n疑是地上霜。',
  signature: '',
};

test('竖排：右起两列、字号合理、无溢出', () => {
  const layout = createLayout(base({ content: poem }), metrics);
  assert.equal(layout.mode, 'vertical');
  assert.ok(layout.fit.size > 20);
  assert.equal(layout.columns.filter((c) => c.kind === 'body').length, 2);
  assert.ok(layout.glyphs.length >= 16);
  assert.equal(layout.fit.overflow, false);
  assert.equal(layout.fit.auto, true);
});

test('竖排：标题在最右、正文在其左', () => {
  const layout = createLayout(base({ content: poem }), metrics);
  const title = layout.columns.find((c) => c.kind === 'title');
  const body = layout.columns.filter((c) => c.kind === 'body');
  assert.ok(title.x > body[0].x);
  assert.ok(body[0].x > body[1].x);
});

test('竖排：规范模式下小点号落到右上', () => {
  const layout = createLayout(
    base({ content: poem, type: { punctAlign: 'right-up' } }),
    metrics,
  );
  const comma = layout.glyphs.find((g) => g.ch === '，');
  assert.equal(comma.kind, 'punct');
  assert.equal(comma.tx, 0.75);
  assert.equal(comma.ty, 0.28);
});

test('竖排：雅致模式下小点号使用字体原位', () => {
  const layout = createLayout(
    base({ content: poem, type: { punctAlign: 'center' } }),
    metrics,
  );
  const comma = layout.glyphs.find((g) => g.ch === '，');
  assert.equal(comma.kind, 'char');
});

test('隐藏标点后不产生标点字形', () => {
  const layout = createLayout(
    base({ content: poem, type: { punctuation: 'hide' } }),
    metrics,
  );
  assert.ok(!layout.glyphs.some((g) => g.ch === '，'));
  assert.ok(!layout.glyphs.some((g) => g.ch === '。'));
});

test('竖排感叹号与问号居中', () => {
  const layout = createLayout(
    base({ content: { ...poem, body: '春！\n夏？' } }),
    metrics,
  );
  const bang = layout.glyphs.find((g) => g.ch === '！');
  assert.equal(bang.kind, 'punct');
  assert.equal(bang.tx, 0.5);
  assert.equal(bang.ty, 0.5);
});

test('横排开引号位于字格上方', () => {
  const layout = createLayout(
    base({
      mode: 'horizontal',
      canvas: { preset: 'landscape', width: 1600, height: 1000 },
      content: { ...poem, body: '“明月”' },
    }),
    metrics,
  );
  const quote = layout.glyphs.find((g) => g.ch === '“');
  assert.equal(quote.kind, 'punct');
  assert.equal(quote.tx, 0.72);
  assert.equal(quote.ty, 0.28);
});

test('竖排书名号旋转 90 度', () => {
  const layout = createLayout(
    base({ content: { ...poem, body: '《静夜思》' } }),
    metrics,
  );
  const mark = layout.glyphs.find((g) => g.ch === '《');
  assert.equal(mark.kind, 'rot');
});

test('横排：标点落到左下，书名号不旋转', () => {
  const layout = createLayout(
    base({
      mode: 'horizontal',
      canvas: { preset: 'landscape', width: 1600, height: 1000 },
      content: poem,
    }),
    metrics,
  );
  const comma = layout.glyphs.find((g) => g.ch === '，');
  assert.equal(comma.kind, 'punct');
  assert.equal(comma.tx, 0.25);
  assert.equal(comma.ty, 0.75);
  assert.ok(layout.lines.some((l) => l.kind === 'body'));
});

test('避头尾：换列后不以标点开头', () => {
  const layout = createLayout(
    base({
      canvas: { preset: 'custom', width: 600, height: 600, margin: 0.05 },
      frame: { style: 'none', grid: 'none' },
      type: { autoSize: false, size: 100, autoFit: false, tracking: 0 },
      content: { title: '', author: '', body: '天地玄黄宇，宙洪荒日月星辰', signature: '' },
    }),
    metrics,
  );
  const bodyCols = layout.columns.filter((c) => c.kind === 'body');
  assert.ok(bodyCols.length >= 3);
  for (const col of bodyCols) {
    const first = col.items[0];
    assert.notEqual(first.ch, '，');
  }
});

test('自动适配：长文不溢出且字号下降', () => {
  const shortLayout = createLayout(base({ content: poem }), metrics);
  const longPoem = {
    title: '长歌行',
    author: '汉·佚名',
    body: '青青园中葵，朝露待日晞。\n阳春布德泽，万物生光辉。\n常恐秋节至，焜黄华叶衰。\n百川东到海，何时复西归。\n少壮不努力，老大徒伤悲。',
    signature: '',
  };
  const longLayout = createLayout(base({ content: longPoem }), metrics);
  assert.equal(longLayout.fit.overflow, false);
  assert.ok(longLayout.fit.size < shortLayout.fit.size);
});

test('界格：竖排生成列线与边线', () => {
  const layout = createLayout(
    base({
      content: { body: '天地玄黄，\n宇宙洪荒。', title: '', author: '', signature: '' },
      frame: { style: 'single', grid: 'columns' },
    }),
    metrics,
  );
  assert.ok(layout.gridLines.length >= 3);
  assert.ok(layout.bodyRect && layout.bodyRect.w > 0);
});

test('落款定位在正文左侧并靠底', () => {
  const layout = createLayout(
    base({ content: { ...poem, signature: '丙午年秋日 书' } }),
    metrics,
  );
  const sig = layout.columns.find((c) => c.kind === 'signature');
  const body = layout.columns.filter((c) => c.kind === 'body');
  assert.ok(sig.x < body[body.length - 1].x);
  assert.ok(sig.top > body[0].top);
});

test('标题字号可小于正文：0.6× 时标题列更窄', () => {
  const layout = createLayout(base({ content: poem, type: { titleScale: 0.6 } }), metrics);
  const title = layout.columns.find((c) => c.kind === 'title');
  const body = layout.columns.find((c) => c.kind === 'body');
  assert.ok(title && body);
  assert.ok(title.size < body.size);
  assert.ok(title.width < body.width);
  assert.equal(title.size, Math.max(11, layout.fit.size * 0.6));
  assert.equal(layout.fit.overflow, false);
});

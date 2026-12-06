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

test('文本块：整体缩放围绕版心中心，字号与坐标同步', () => {
  const normal = createLayout(base({ content: poem }), metrics);
  const scaled = createLayout(base({ content: poem, type: { blockScale: 1.2 } }), metrics);
  assert.equal(scaled.glyphs.length, normal.glyphs.length);

  const g0 = normal.glyphs[0];
  const g1 = scaled.glyphs[0];
  assert.ok(Math.abs(g1.size - g0.size * 1.2) < 1e-6);

  const cx = scaled.content.x + scaled.content.w / 2;
  const cy = scaled.content.y + scaled.content.h / 2;
  assert.ok(Math.abs(g1.x - (cx + (g0.x - cx) * 1.2)) < 1e-6);
  assert.ok(Math.abs(g1.cellTop - (cy + (g0.cellTop - cy) * 1.2)) < 1e-6);
  assert.ok(scaled.glyphs.every((g) => Number.isFinite(g.x) && Number.isFinite(g.cellTop) && Number.isFinite(g.size)));
});

test('文本块：横排缩放与平移同样生效', () => {
  const layout = createLayout(base({
    content: poem,
    mode: 'horizontal',
    canvas: { preset: 'landscape', width: 1600, height: 1000 },
    frame: { grid: 'columns' },
    type: { blockScale: 0.9, blockOffsetX: 0.05, blockOffsetY: -0.03 },
  }), metrics);
  assert.ok(layout.glyphs.length > 0);
  assert.ok(layout.lines.length > 0);
  assert.ok(layout.gridLines.length > 0);
  assert.ok(layout.bodyRect && layout.bodyRect.w > 0);
  assert.ok(layout.glyphs.every((g) => Number.isFinite(g.x) && Number.isFinite(g.cellTop) && Number.isFinite(g.size)));
});

test('文本块：平移时界格跟随文字', () => {
  const normal = createLayout(base({ content: poem, frame: { grid: 'columns' } }), metrics);
  const moved = createLayout(
    base({ content: poem, frame: { grid: 'columns' }, type: { blockOffsetX: 0.1, blockOffsetY: -0.05 } }),
    metrics,
  );

  const g0 = normal.glyphs[0];
  const g1 = moved.glyphs[0];
  assert.ok(Math.abs(g1.x - (g0.x + 0.1 * moved.width)) < 1e-6);
  assert.ok(Math.abs(g1.cellTop - (g0.cellTop - 0.05 * moved.height)) < 1e-6);
  assert.equal(g1.size, g0.size);

  assert.ok(normal.gridLines.length > 0 && moved.gridLines.length > 0);
  assert.ok(Math.abs(moved.gridLines[0].x1 - (normal.gridLines[0].x1 + 0.1 * moved.width)) < 1e-6);
});

test('文本块：超出画布时标记 blockOverflow', () => {
  const normal = createLayout(base({ content: poem }), metrics);
  assert.equal(normal.fit.blockOverflow, false);

  const over = createLayout(
    base({ content: poem, type: { blockScale: 1.5, blockOffsetX: 0.4, blockOffsetY: 0.4 } }),
    metrics,
  );
  assert.equal(over.fit.blockOverflow, true);
});

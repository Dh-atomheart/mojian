/**
 * 排版规则的可验证断言：挤压、句读断列、网格量化、字号搜索、悬挂、竖排形。
 * 验收方式照搬调研文档第 6 节：坐标断言 + 固定样张。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLayout } from '../app/js/layout.js';
import { splitClauses, groupClauses } from '../app/js/linebreak.js';
import { targetFor, inkPadding, squeezeCut } from '../app/js/punct.js';
import { DEFAULT_STATE, clone, deepMerge } from '../app/js/state.js';

const PUNCT = ['，', '。', '、', '；', '：', '！', '？', '「', '」', '『', '』',
  '（', '）', '《', '》', '【', '】', '—', '…', '·'];

/** 无字体的度量桩：全角 1em，标点墨迹按「小方点」估。 */
function makeMetrics(over = {}) {
  return {
    family: 'Test',
    ascentEm: 0.845,
    descentEm: 0.155,
    advance: () => 1,
    textWidth: (text, size) => Array.from(text).length * size,
    punct: Object.fromEntries(PUNCT.map((ch) => [ch, { cx: 0.5, cyUp: 0.35, w: 0.2, h: 0.22 }])),
    ...over,
  };
}

const metrics = makeMetrics();

function base(patch = {}) {
  return deepMerge(clone(DEFAULT_STATE), patch);
}

function bodyCols(layout) {
  return layout.columns.filter((c) => c.kind === 'body');
}

/* ---------------- 句读切分 ---------------- */

test('句读：终止符与紧随的闭标点并成一句', () => {
  const clauses = splitClauses(Array.from('他说：「明月。」又走了。'));
  assert.deepEqual(clauses.map((c) => c.join('')), ['他说：', '「明月。」', '又走了。']);
});

test('句读：连续终止符（！？、……、？——）不被拆开', () => {
  assert.deepEqual(splitClauses(Array.from('好！？')).map((c) => c.join('')), ['好！？']);
  assert.deepEqual(splitClauses(Array.from('风……雨')).map((c) => c.join('')), ['风……', '雨']);
  assert.deepEqual(
    splitClauses(Array.from('你怕不怕？——')).map((c) => c.join('')),
    ['你怕不怕？——'],
    '破折号跟着问号，不能自成一句',
  );
});

test('断列：破折号不会单独占一列', () => {
  const layout = createLayout(
    base({
      canvas: { preset: 'custom', width: 620, height: 700, margin: 0.05 },
      frame: { style: 'none', grid: 'none' },
      type: { autoSize: false, size: 90, autoFit: false },
      content: { title: '', author: '', body: '可是还有一个我，你怕不怕？——', signature: '' },
    }),
    metrics,
  );
  for (const col of bodyCols(layout)) {
    const chars = col.items.map((i) => i.ch).join('');
    assert.ok(chars.length > 1, `不该出现只含标点的列：${chars}`);
    assert.ok(!'，。、；：！？—…」'.includes(col.items[0].ch), `列首不该是 ${col.items[0].ch}`);
  }
});

test('句读：两句一列按组切分', () => {
  const clauses = splitClauses(Array.from('一二三，四五六。七八九。'));
  assert.deepEqual(groupClauses(clauses, 2).map((c) => c.join('')), ['一二三，四五六。', '七八九。']);
});

/* ---------------- 标点挤压 ---------------- */

function pairLayout(squeeze) {
  return createLayout(
    base({
      canvas: { preset: 'custom', width: 700, height: 1000, margin: 0.06 },
      frame: { style: 'none', grid: 'none' },
      type: { autoSize: false, size: 100, autoFit: false, squeeze },
      content: { title: '', author: '', body: '他说：「明月。」', signature: '' },
    }),
    metrics,
  );
}

test('挤压：关闭时「。」各占一字', () => {
  const layout = pairLayout('off');
  const col = bodyCols(layout)[0];
  const period = col.items.find((i) => i.ch === '。');
  const close = col.items.find((i) => i.ch === '」');
  assert.equal(close.top - period.top, 100);
});

test('挤压：相邻标点收紧到 1.5 字幅以内', () => {
  const off = bodyCols(pairLayout('off'))[0];
  const on = bodyCols(pairLayout('adjacent'))[0];
  const pairLen = (col) => {
    const i = col.items.findIndex((it) => it.ch === '。');
    const j = col.items.findIndex((it) => it.ch === '」');
    return col.items[j].top + col.items[j].adv - col.items[i].top;
  };
  assert.equal(pairLen(off), 200);
  assert.ok(pairLen(on) < 150, `挤压后「。」占 ${pairLen(on)}px`);
  assert.ok(pairLen(on) > 80, '挤压不应把两个字挤成一团');
});

test('挤压：半格档把点号压到半字宽，括号仍占满', () => {
  const col = bodyCols(pairLayout('half'))[0];
  const period = col.items.find((i) => i.ch === '。');
  const open = col.items.find((i) => i.ch === '「');
  assert.equal(period.adv, 50);
  assert.equal(open.adv, 100);
});

test('挤压：列末标点只算到墨迹末端', () => {
  const layout = createLayout(
    base({
      canvas: { preset: 'custom', width: 700, height: 1000, margin: 0.06 },
      frame: { style: 'none', grid: 'none' },
      type: { autoSize: false, size: 100, autoFit: false },
      content: { title: '', author: '', body: '春眠不觉晓，', signature: '' },
    }),
    metrics,
  );
  const col = bodyCols(layout)[0];
  const last = col.items[col.items.length - 1];
  assert.equal(last.ch, '，');
  assert.ok(col.height < last.top + 100, '列高不该包含标点后的整格空白');
  assert.ok(col.height > last.top + 20, '也不该把标点整个吃掉');
});

test('挤压：留白由目标位与实测墨迹算出，随字体变化', () => {
  const small = inkPadding('。」'[0], 'vertical', 'right-up');
  const thin = makeMetrics({
    punct: Object.fromEntries(PUNCT.map((ch) => [ch, { cx: 0.5, cyUp: 0.35, w: 0.1, h: 0.1 }])),
  });
  const layout = createLayout(
    base({
      canvas: { preset: 'custom', width: 700, height: 1000, margin: 0.06 },
      frame: { style: 'none', grid: 'none' },
      type: { autoSize: false, size: 100, autoFit: false },
      content: { title: '', author: '', body: '。', signature: '' },
    }),
    thin,
  );
  const item = bodyCols(layout)[0].items[0];
  assert.ok(item.pad.tail > small.tail, '墨迹更小的字体，尾部留白应更大');
});

/* ---------------- 避头尾与断列 ---------------- */

test('断列：句界处断开，列首不出现标点', () => {
  const layout = createLayout(
    base({
      canvas: { preset: 'custom', width: 700, height: 900, margin: 0.05 },
      frame: { style: 'none', grid: 'none' },
      type: { autoSize: false, size: 90, autoFit: false },
      content: { title: '', author: '', body: '我欲乘风归去，又恐琼楼玉宇，高处不胜寒。', signature: '' },
    }),
    metrics,
  );
  const cols = bodyCols(layout);
  assert.ok(cols.length >= 2);
  for (const col of cols) {
    const first = col.items[0];
    assert.ok(!'，。、；：！？」』）》'.includes(first.ch), `列首不该是 ${first.ch}`);
  }
  // 每列都以句读收尾，说明断在句界而非句中
  for (const col of cols.slice(0, -1)) {
    const last = col.items[col.items.length - 1];
    assert.ok('，。！？；：'.includes(last.ch) || col === cols[cols.length - 1]);
  }
});

test('断列：整行满排会切断句中，句读档不会', () => {
  const body = '明月几时有，把酒问青天。';
  const common = {
    canvas: { preset: 'custom', width: 420, height: 520, margin: 0.05 },
    frame: { style: 'none', grid: 'none' },
    type: { autoSize: false, size: 60, autoFit: false },
    content: { title: '', author: '', body, signature: '' },
  };
  const line = createLayout(base(deepMerge(clone(common), { type: { columnBreak: 'line' } })), metrics);
  const clause = createLayout(base(deepMerge(clone(common), { type: { columnBreak: 'clause' } })), metrics);
  const ends = (l) => bodyCols(l).map((c) => c.items[c.items.length - 1].ch);
  assert.ok(ends(line).some((ch) => !'，。！？；：'.includes(ch)), '整行满排应在句中切断');
  assert.ok(ends(clause).every((ch) => '，。！？；：'.includes(ch)), '句读档每列都应止于句读');
});

/* ---------------- 网格量化与字号 ---------------- */

test('网格：列 x 为整数，列高不超出量化后的字格数', () => {
  const layout = createLayout(base({ content: { body: '床前明月光，疑是地上霜。', title: '', author: '', signature: '' } }), metrics);
  for (const col of bodyCols(layout)) {
    assert.equal(col.x, Math.round(col.x));
  }
  const size = layout.fit.size;
  const cells = Math.floor((layout.content.h + 0.5) / size);
  for (const col of bodyCols(layout)) {
    assert.ok(col.height <= cells * size + 0.6, `列高 ${col.height} 超过 ${cells} 格`);
  }
});

test('网格：行长为字号整数倍', () => {
  const layout = createLayout(
    base({
      mode: 'horizontal',
      canvas: { preset: 'landscape', width: 1600, height: 1000 },
      content: { title: '', author: '', body: '横看成岭侧成峰，远近高低各不同。', signature: '' },
    }),
    metrics,
  );
  const size = layout.fit.size;
  const maxW = Math.floor(layout.content.w / size) * size;
  for (const line of layout.lines.filter((l) => l.kind === 'body')) {
    assert.ok(line.width <= maxW + 0.6, `行宽 ${line.width} 超过 ${maxW}`);
  }
});

test('字号：二分取到最大可用整数号，明显更大就不行', () => {
  const content = { body: '床前明月光，疑是地上霜。', title: '', author: '', signature: '' };
  const layout = createLayout(base({ content }), metrics);
  const size = layout.fit.size;
  assert.equal(size, Math.round(size));
  const probe = Math.round(size * 1.35);
  const bigger = createLayout(base({ content, type: { autoSize: false, autoFit: false, size: probe } }), metrics);
  assert.equal(bigger.fit.overflow, true, `字号 ${probe} 应放不下`);
  assert.equal(bigger.fit.size, probe);
});

test('字号：按句断列比整行满排能排更大字号', () => {
  const content = { title: '', author: '', body: '我欲乘风归去，又恐琼楼玉宇，高处不胜寒。', signature: '' };
  const clause = createLayout(base({ content, type: { columnBreak: 'clause' } }), metrics);
  const line = createLayout(base({ content, type: { columnBreak: 'line' } }), metrics);
  assert.ok(clause.fit.size > line.fit.size, `${clause.fit.size} 应大于 ${line.fit.size}`);
});

/* ---------------- 悬挂 ---------------- */

test('悬挂：列末标点不计入列高，但仍绘制', () => {
  const content = { title: '', author: '', body: '春眠不觉晓，', signature: '' };
  const normal = createLayout(base({ content }), metrics);
  const hanged = createLayout(base({ content, type: { hanging: true } }), metrics);
  const n = bodyCols(normal)[0];
  const h = bodyCols(hanged)[0];
  assert.ok(h.height < n.height, '悬挂后列高应更短');
  assert.equal(h.height, h.items[h.items.length - 1].top);
  assert.ok(hanged.glyphs.some((g) => g.ch === '，'), '悬挂不等于删掉标点');
});

/* ---------------- 竖排形与縦中横 ---------------- */

test('竖排形：字体有﹁﹂时用它，而不是旋转', () => {
  const withForms = makeMetrics({
    hasGlyph: (ch) => '﹁﹂﹃﹄︵︶︽︾︱︙'.includes(ch),
  });
  const layout = createLayout(
    base({ content: { title: '', author: '', body: '「明月」', signature: '' } }),
    withForms,
  );
  const open = layout.glyphs.find((g) => g.ch === '﹁');
  assert.ok(open, '应使用竖排形');
  assert.equal(open.kind, 'char');
  assert.ok(!layout.glyphs.some((g) => g.kind === 'rot'));
});

test('竖排形：缺字时退回旋转', () => {
  const layout = createLayout(
    base({ content: { title: '', author: '', body: '「明月」', signature: '' } }),
    metrics,
  );
  assert.ok(layout.glyphs.some((g) => g.ch === '「' && g.kind === 'rot'));
});

test('竖排左开右闭的墨迹位置朝引文收拢', () => {
  const open = targetFor('「', 'vertical', 'right-up');
  const close = targetFor('」', 'vertical', 'right-up');
  assert.ok(open[1] > 0.5, '左开号墨在下侧');
  assert.ok(close[1] < 0.5, '右闭号墨在上侧');
  const cut = squeezeCut(
    { isPunct: true, pad: inkPadding('。', 'vertical', 'right-up') },
    { isPunct: true, pad: inkPadding('」', 'vertical', 'right-up') },
  );
  assert.ok(cut > 0.2, '」「应是可压的相邻标点');
});

test('縦中横：数字串压进一个字格', () => {
  const layout = createLayout(
    base({
      type: { digitOrient: 'tcy' },
      content: { title: '', author: '', body: '二十四年', signature: '' },
    }),
    metrics,
  );
  assert.ok(!layout.glyphs.some((g) => g.kind === 'tcy'), '纯汉字不该出现纵中横');

  const withDigits = createLayout(
    base({
      type: { digitOrient: 'tcy' },
      content: { title: '', author: '', body: '丙午 2026 年', signature: '' },
    }),
    metrics,
  );
  const tcy = withDigits.glyphs.find((g) => g.kind === 'tcy');
  assert.ok(tcy, '2026 应压成一格');
  assert.equal(tcy.cellH, tcy.size);
});

/* ---------------- 中西混排 ---------------- */

test('中西混排：插入 1/4 字空，点号旁不加', () => {
  const content = { title: '', author: '', body: '明月无ABC风', signature: '' };
  const common = {
    mode: 'horizontal',
    canvas: { preset: 'landscape', width: 1600, height: 1000 },
    content,
  };
  const off = createLayout(base(deepMerge(clone(common), { type: { latinSpace: false } })), metrics);
  const on = createLayout(base(deepMerge(clone(common), { type: { latinSpace: true } })), metrics);
  const width = (l) => l.lines.filter((x) => x.kind === 'body').reduce((a, x) => a + x.width, 0);
  const size = on.fit.size;
  const diff = width(on) - width(off);
  assert.ok(diff > 0, '开启后行宽应增加');
  assert.ok(Math.abs(diff / size - 0.5) < 0.01, `两侧各 1/4 字，合计 ${diff / size} 字`);

  // 中文点号旁不加空隙
  const puncted = createLayout(
    base(deepMerge(clone(common), {
      content: { title: '', author: '', body: '明，ABC', signature: '' },
      type: { latinSpace: false },
    })),
    metrics,
  );
  const punctedOn = createLayout(
    base(deepMerge(clone(common), {
      content: { title: '', author: '', body: '明，ABC', signature: '' },
      type: { latinSpace: true },
    })),
    metrics,
  );
  assert.equal(width(punctedOn), width(puncted));
});

/* ---------------- 标题与词牌 ---------------- */

test('标题：词牌与题在间隔号处分成两列', () => {
  const layout = createLayout(
    base({ content: { title: '水调歌头·明月几时有', author: '', body: '明月几时有', signature: '' } }),
    metrics,
  );
  const titles = layout.columns.filter((c) => c.kind === 'title');
  assert.equal(titles.length, 2);
  assert.ok(titles[0].x > titles[1].x, '词牌在右');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBatch, validateBatch, suggestName } from '../app/js/export.js';
import { ganzhiYear, seasonName } from '../app/js/date.js';

test('批量解析：--- 分隔、标题与作者', () => {
  const text = [
    '静夜思', '李白', '床前明月光，疑是地上霜。',
    '---',
    '江雪', '唐·柳宗元', '千山鸟飞绝，万径人踪灭。',
  ].join('\n');
  const poems = parseBatch(text);
  assert.equal(poems.length, 2);
  assert.equal(poems[0].title, '静夜思');
  assert.equal(poems[0].author, '李白');
  assert.equal(poems[1].author, '唐·柳宗元');
  assert.ok(poems[1].body.includes('千山鸟飞绝'));
});

test('批量解析：正文短句不会被误认成作者', () => {
  const [poem] = parseBatch('无题\n床前明月光\n疑是地上霜');
  assert.equal(poem.title, '无题');
  assert.equal(poem.author, '');
  assert.equal(poem.body, '床前明月光\n疑是地上霜');
});

test('批量解析：空正文给出提示', () => {
  const poems = parseBatch('只有标题');
  assert.equal(validateBatch(poems), '第 1 首没有正文。');
});

test('批量解析：空文本与数量上限', () => {
  assert.ok(validateBatch(parseBatch('')));
  const many = Array.from({ length: 51 }, (_, i) => `题${i}\n正文${i}`);
  assert.ok(validateBatch(parseBatch(many.join('\n---\n'))).includes('50'));
});

test('文件名清洗与扩展名', () => {
  const name = suggestName({ content: { title: '静/夜:思', author: '唐·李白' } }, 'png');
  assert.equal(name, '静_夜_思_唐李白.png');
  assert.ok(suggestName({ content: { title: '', author: '' } }, 'jpg').endsWith('.jpg'));
});

test('干支与节令', () => {
  assert.equal(ganzhiYear(new Date('2024-06-01T00:00:00')), '甲辰');
  assert.equal(ganzhiYear(new Date('2026-06-01T00:00:00')), '丙午');
  assert.equal(seasonName(new Date('2026-02-01T00:00:00')), '冬');
  assert.equal(seasonName(new Date('2026-06-01T00:00:00')), '夏');
  assert.equal(seasonName(new Date('2026-09-01T00:00:00')), '秋');
  assert.equal(seasonName(new Date('2026-12-01T00:00:00')), '冬');
});

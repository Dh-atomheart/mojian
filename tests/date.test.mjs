import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chineseDay, chineseYear, lunarDate, monthHonorific, timeSignatureTemplates,
} from '../app/js/date.js';

test('中文年份与农历日', () => {
  assert.equal(chineseYear(2026), '二〇二六');
  assert.equal(chineseYear(1999), '一九九九');
  assert.equal(chineseDay(1), '初一');
  assert.equal(chineseDay(10), '初十');
  assert.equal(chineseDay(11), '十一');
  assert.equal(chineseDay(20), '二十');
  assert.equal(chineseDay(21), '廿一');
  assert.equal(chineseDay(29), '廿九');
  assert.equal(chineseDay(30), '三十');
});

test('月令：孟仲季与四季', () => {
  assert.equal(monthHonorific(1), '孟春');
  assert.equal(monthHonorific(2), '仲春');
  assert.equal(monthHonorific(3), '季春');
  assert.equal(monthHonorific(4), '孟夏');
  assert.equal(monthHonorific(7), '孟秋');
  assert.equal(monthHonorific(8), '仲秋');
  assert.equal(monthHonorific(10), '孟冬');
  assert.equal(monthHonorific(12), '季冬');
});

test('农历：2026-12-06 为十月廿八、孟冬', () => {
  const info = lunarDate(new Date(2026, 11, 6, 12));
  assert.ok(info);
  assert.equal(info.month, 10);
  assert.equal(info.day, 28);
  assert.equal(info.monthName, '十月');
  assert.equal(info.dayName, '廿八');
  assert.equal(info.honorific, '孟冬');
  assert.equal(info.leap, false);
});

test('农历：闰月与正月初一', () => {
  const leap = lunarDate(new Date(2025, 6, 25, 12));
  assert.equal(leap.leap, true);
  assert.equal(leap.month, 6);
  assert.equal(leap.monthName, '闰六月');
  assert.equal(leap.honorific, '季夏');

  const cny = lunarDate(new Date(2026, 1, 17, 12));
  assert.equal(cny.monthName, '正月');
  assert.equal(cny.dayName, '初一');
  assert.equal(cny.honorific, '孟春');
});

test('时间落款模板：五款文案克制且完整', () => {
  const templates = timeSignatureTemplates(new Date(2026, 11, 6, 12));
  assert.deepEqual(templates.map((t) => t.text), [
    '岁次丙午孟冬',
    '岁次丙午小雪',
    '丙午年孟冬',
    '丙午年十月廿八',
    '二〇二六年冬',
  ]);
  assert.deepEqual(templates.map((t) => t.note), ['月令', '节气', '月令·简', '农历', '公历']);

  // 交节之后，节气模板应换成大雪。
  const afterTerm = timeSignatureTemplates(new Date('2026-12-07T04:00:00Z'));
  assert.ok(afterTerm.some((t) => t.text === '岁次丙午大雪'));

  // 一月按农历仍在冬季，不能按公历季度写成「春」。
  const january = timeSignatureTemplates(new Date(2027, 0, 15, 12));
  assert.equal(january[january.length - 1].text, '二〇二七年冬');
});

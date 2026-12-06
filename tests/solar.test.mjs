import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SOLAR_TERMS, currentSolarTerm, solarLongitude, solarTermInstant,
} from '../app/js/solar.js';

function angleDiff(a, b) {
  return ((a - b + 540) % 360) - 180;
}

test('二十四节气：数量与顺序', () => {
  assert.equal(SOLAR_TERMS.length, 24);
  assert.equal(SOLAR_TERMS[0], '小寒');
  assert.equal(SOLAR_TERMS[2], '立春');
  assert.equal(SOLAR_TERMS[5], '春分');
  assert.equal(SOLAR_TERMS[11], '夏至');
  assert.equal(SOLAR_TERMS[23], '冬至');
});

test('交节时刻：太阳黄经等于目标', () => {
  for (const index of [0, 2, 5, 11, 17, 23]) {
    const instant = solarTermInstant(2026, index);
    const target = (285 + index * 15) % 360;
    const diff = angleDiff(solarLongitude(instant), target);
    assert.ok(Math.abs(diff) < 0.02, `第 ${index} 个节气黄经差 ${diff}°`);
  }
});

test('节气时刻：2024 立春与冬至不超过公开历书 20 分钟', () => {
  const lichun = solarTermInstant(2024, 2);
  const knownLichun = new Date(Date.UTC(2024, 1, 4, 8, 26)); // 北京 16:26
  assert.ok(Math.abs(lichun - knownLichun) < 20 * 60000);

  const dongzhi = solarTermInstant(2024, 23);
  const knownDongzhi = new Date(Date.UTC(2024, 11, 21, 9, 20)); // 北京 17:20
  assert.ok(Math.abs(dongzhi - knownDongzhi) < 20 * 60000);
});

test('当前节气：大雪交节前后与跨年', () => {
  assert.equal(currentSolarTerm(new Date('2026-12-07T02:00:00Z')).name, '小雪');
  assert.equal(currentSolarTerm(new Date('2026-12-07T04:00:00Z')).name, '大雪');
  assert.equal(currentSolarTerm(new Date('2026-01-01T04:00:00Z')).name, '冬至');
});

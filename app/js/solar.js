// 二十四节气：用太阳视黄经求节气时刻，不依赖预置表。
// 精度约 ±0.01°（≈十几分钟），用于按「当前节气」生成落款足够。
// 公式取自 Meeus《Astronomical Algorithms》低精度太阳位置。

const DAY_MS = 86400000;
const J2000 = 2451545.0;
const SYNODIC_DEG_PER_DAY = 0.98564736;

export const SOLAR_TERMS = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分',
  '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分',
  '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
];

function normalize(deg) {
  const d = deg % 360;
  return d < 0 ? d + 360 : d;
}

/** 视黄经，度；0° 为春分。 */
export function solarLongitude(date) {
  const jd = date.getTime() / DAY_MS + 2440587.5;
  const T = (jd - J2000) / 36525;

  const meanLongitude = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const meanAnomaly = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * (Math.PI / 180);
  const equationOfCenter = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(meanAnomaly)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * meanAnomaly)
    + 0.000289 * Math.sin(3 * meanAnomaly);
  const omega = (125.04 - 1934.136 * T) * (Math.PI / 180);

  return normalize(meanLongitude + equationOfCenter - 0.00569 - 0.00478 * Math.sin(omega));
}

function signedDiff(deg) {
  return ((deg + 540) % 360) - 180;
}

/**
 * 某年第 index 个节气的时刻（UTC）。
 * index 0 = 小寒（黄经 285°），23 = 冬至（270°）。
 */
export function solarTermInstant(year, index) {
  if (!(index >= 0 && index < 24)) return null;
  const target = (285 + index * 15) % 360;
  // 1 月 6 日附近为小寒，之后每个节气约 15.2184 天。
  let t = Date.UTC(year, 0, 6, 12) + index * 15.2184 * DAY_MS;

  for (let i = 0; i < 10; i++) {
    const diff = signedDiff(solarLongitude(new Date(t)) - target);
    t -= (diff / SYNODIC_DEG_PER_DAY) * DAY_MS;
  }
  return new Date(t);
}

export function solarTermsOfYear(year) {
  return SOLAR_TERMS.map((name, index) => ({
    name,
    index,
    date: solarTermInstant(year, index),
  }));
}

/**
 * 当前所处的节气（最近一个已交节的气）。
 * 同时取前后两年，处理元旦前后与跨年。
 */
export function currentSolarTerm(date = new Date()) {
  const year = date.getFullYear();
  const terms = [
    ...solarTermsOfYear(year - 1),
    ...solarTermsOfYear(year),
  ];

  let current = terms[0];
  for (const term of terms) {
    if (!term.date || term.date.getTime() > date.getTime()) break;
    current = term;
  }
  return current;
}

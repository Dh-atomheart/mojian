import { currentSolarTerm } from './solar.js';

export function ganzhiYear(date = new Date()) {
  try {
    const s = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { year: 'numeric' }).format(date);
    const m = s.match(/([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])/);
    if (m) return m[1];
  } catch { /* fall through */ }
  const y = date.getFullYear();
  const stems = '甲乙丙丁戊己庚辛壬癸';
  const branches = '子丑寅卯辰巳午未申酉戌亥';
  return stems[(((y - 4) % 10) + 10) % 10] + branches[(((y - 4) % 12) + 12) % 12];
}

export function seasonName(date = new Date()) {
  const lunar = lunarDate(date);
  if (lunar) return lunar.honorific.slice(-1);

  // 农历不可用时退回气象季节：12–2 月为冬，而不是按季度把一月算成春。
  const m = date.getMonth() + 1;
  if (m === 12 || m <= 2) return '冬';
  if (m <= 5) return '春';
  if (m <= 8) return '夏';
  return '秋';
}

const CN_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** 2026 → 二〇二六；落款用「〇」，不用「零」。 */
export function chineseYear(year) {
  return String(Math.trunc(Number(year))).replace(/\d/g, (d) => CN_DIGITS[Number(d)]);
}

/** 农历日：1 → 初一，11 → 十一，21 → 廿一，30 → 三十。 */
export function chineseDay(day) {
  const n = Math.trunc(Number(day));
  if (!(n >= 1 && n <= 30)) return '';
  if (n === 10) return '初十';
  if (n < 10) return '初' + CN_DIGITS[n];
  if (n < 20) return '十' + CN_DIGITS[n - 10];
  if (n === 20) return '二十';
  if (n < 30) return '廿' + CN_DIGITS[n - 20];
  return '三十';
}

/** 农历月令：正月 → 孟春，八月 → 仲秋，十月 → 孟冬。 */
export function monthHonorific(month) {
  const n = Math.trunc(Number(month));
  if (!(n >= 1 && n <= 12)) return '';
  const index = n - 1;
  return ['孟', '仲', '季'][index % 3] + ['春', '夏', '秋', '冬'][Math.floor(index / 3)];
}

function lunarParts(date, options) {
  try {
    return new Intl.DateTimeFormat('zh-CN-u-ca-chinese', options).formatToParts(date);
  } catch {
    return null;
  }
}

/** 取农历月日；不支持中国农历的环境返回 null。 */
export function lunarDate(date = new Date()) {
  const numeric = lunarParts(date, { month: 'numeric', day: 'numeric' });
  const long = lunarParts(date, { month: 'long' });
  if (!numeric || !long) return null;

  const monthRaw = numeric.find((p) => p.type === 'month')?.value || '';
  const dayRaw = numeric.find((p) => p.type === 'day')?.value || '';
  const monthName = long.find((p) => p.type === 'month')?.value || '';
  const month = Number(monthRaw.replace('闰', ''));
  const day = Number(dayRaw);
  if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= 30)) return null;

  return {
    month,
    day,
    monthName,
    dayName: chineseDay(day),
    leap: monthRaw.startsWith('闰'),
    honorific: monthHonorific(month),
  };
}

/**
 * 时间落款模板：全部是纯时间短语，姓名与「书」由用户自己补。
 * 文案克制，不堆「岁在」「岁次」这类重复词，也不用生僻月令。
 */
export function timeSignatureTemplates(date = new Date()) {
  const ganzhi = ganzhiYear(date);
  const lunar = lunarDate(date);
  const templates = [];

  if (lunar) {
    templates.push({ id: 'month-order', note: '月令', text: `岁次${ganzhi}${lunar.honorific}` });
  }
  templates.push({ id: 'solar-term', note: '节气', text: `岁次${ganzhi}${currentSolarTerm(date).name}` });
  if (lunar) {
    templates.push(
      { id: 'month-order-short', note: '月令·简', text: `${ganzhi}年${lunar.honorific}` },
      { id: 'lunar-date', note: '农历', text: `${ganzhi}年${lunar.monthName}${lunar.dayName}` },
    );
  }

  templates.push({
    id: 'gregorian',
    note: '公历',
    // 年份用公历，季节仍按农历月令取「春夏秋冬」，避免一月被按季度算成春。
    text: `${chineseYear(date.getFullYear())}年${lunar ? lunar.honorific.slice(-1) : seasonName(date)}`,
  });

  return templates;
}

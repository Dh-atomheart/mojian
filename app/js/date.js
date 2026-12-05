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
  const m = date.getMonth() + 1;
  return ['春', '夏', '秋', '冬'][Math.min(3, Math.floor((m - 1) / 3))];
}

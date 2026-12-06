/**
 * 句读断列（诗笺的领域规则）
 *
 * 竖排诗/词不该按「每列最多 N 字」硬切：一句一列，或两句一列，列高天然整齐，
 * 也不会把逗号切到列首。本模块只负责「切句」与「组列」，入列与挤压交给 layout.js。
 */

/** 表示「句子在此收住」的标点。 */
const TERMINATORS = new Set(Array.from('，。、；：！？,.;:!?'));

/** 收尾时一并吞掉的闭标点：`。」`「！？」「……」都不该被拆开。 */
const CLOSERS = new Set(Array.from('」』）》】〕〉”’'));

const ABSORB = new Set(Array.from('…—'));

/**
 * 按句读把一串字形切成句子。终止符与其后紧随的闭标点、
 * 连续终止符、破折号/省略号都会并进同一句，保证 `。」`、`！？`、`？——`、`……` 不被拆散。
 */
export function splitClauses(chars) {
  const out = [];
  let cur = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    cur.push(ch);
    if (!TERMINATORS.has(ch) && !ABSORB.has(ch)) continue;

    while (i + 1 < chars.length) {
      const next = chars[i + 1];
      const absorb = CLOSERS.has(next) || TERMINATORS.has(next) || ABSORB.has(next);
      if (!absorb) break;
      cur.push(next);
      i++;
    }
    out.push(cur);
    cur = [];
  }
  if (cur.length) out.push(cur);
  return out;
}

/**
 * 把句子组成列单元。
 * @param {string[][]} clauses splitClauses 的结果
 * @param {number} perColumn 1 = 一句一列；2 = 两句一列
 */
export function groupClauses(clauses, perColumn = 1) {
  if (perColumn !== 2) return clauses;
  const out = [];
  for (let i = 0; i < clauses.length; i += 2) {
    out.push(i + 1 < clauses.length ? clauses[i].concat(clauses[i + 1]) : clauses[i]);
  }
  return out;
}

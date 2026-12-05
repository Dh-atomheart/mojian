export const CANVAS_PRESETS = [
  { id: 'portrait', name: '竖幅 3:4', w: 1200, h: 1600 },
  { id: 'phone', name: '手机壁纸 9:16', w: 1080, h: 1920 },
  { id: 'square', name: '方图 1:1', w: 1440, h: 1440 },
  { id: 'landscape', name: '横幅 8:5', w: 1600, h: 1000 },
  { id: 'a4', name: 'A4 · 300dpi', w: 2480, h: 3508 },
  { id: 'custom', name: '自定义', w: null, h: null },
];

export const PAPER_PRESETS = [
  { id: 'xuan', name: '生宣', color: '#f6f1e6', texture: 0.35, stains: 0.22 },
  { id: 'shuxuan', name: '熟宣', color: '#f8f3e9', texture: 0.16, stains: 0.12 },
  { id: 'jiuzhi', name: '旧纸', color: '#e8dcc0', texture: 0.62, stains: 0.48 },
  { id: 'subai', name: '素白', color: '#fbf8f0', texture: 0.10, stains: 0.10 },
  { id: 'zhuqing', name: '竹青', color: '#eef1e6', texture: 0.30, stains: 0.18 },
  { id: 'yedu', name: '夜读', color: '#1d1f1e', texture: 0.22, stains: 0.12 },
];

export const INK_COLORS = [
  '#211d1a', '#8f2f24', '#2b3a42', '#1f3352', '#6b4a2f', '#8a6d3b', '#2f3d34', '#4a4a4a',
];

export const PAPER_COLORS = [
  '#f6f1e6', '#fbf8f0', '#efe6d2', '#e8dcc0', '#eef1e6', '#eceae4', '#1d1f1e', '#2a2723',
];

export const THEMES = [
  {
    id: 'xuan',
    name: '素笺',
    patch: {
      theme: 'xuan',
      ink: { color: '#211d1a' },
      paper: { preset: 'xuan', color: '#f6f1e6', texture: 0.32, stains: 0.20, vignette: 0.10 },
      frame: { style: 'single', width: 1, color: '', inset: 0.045, grid: 'none', gridOpacity: 0.2, corners: false },
      type: { titleScale: 1.5, colGap: 0.78, lineGap: 1.8, punctAlign: 'right-up' },
    },
  },
  {
    id: 'zhusha',
    name: '朱墨',
    patch: {
      theme: 'zhusha',
      ink: { color: '#8f2f24' },
      paper: { preset: 'xuan', color: '#f7efe0', texture: 0.34, stains: 0.24, vignette: 0.12 },
      frame: { style: 'double', width: 1, color: '', inset: 0.05, grid: 'none', gridOpacity: 0.22, corners: true },
      type: { titleScale: 1.56, colGap: 0.86, lineGap: 1.82, punctAlign: 'right-up' },
    },
  },
  {
    id: 'qingjian',
    name: '青简',
    patch: {
      theme: 'qingjian',
      ink: { color: '#243f37' },
      paper: { preset: 'zhuqing', color: '#eef1e6', texture: 0.30, stains: 0.16, vignette: 0.10 },
      frame: { style: 'none', width: 1, color: '', inset: 0.045, grid: 'columns', gridOpacity: 0.28, corners: false },
      type: { titleScale: 1.46, colGap: 0.92, lineGap: 1.86, punctAlign: 'right-up' },
    },
  },
  {
    id: 'yedu',
    name: '夜读',
    patch: {
      theme: 'yedu',
      ink: { color: '#e9dfc7' },
      paper: { preset: 'yedu', color: '#1d1f1e', texture: 0.22, stains: 0.12, vignette: 0.34 },
      frame: { style: 'single', width: 1, color: '#b08d57', inset: 0.05, grid: 'none', gridOpacity: 0.2, corners: false },
      type: { titleScale: 1.5, colGap: 0.84, lineGap: 1.82, punctAlign: 'right-up' },
    },
  },
  {
    id: 'jiuzhi',
    name: '旧纸',
    patch: {
      theme: 'jiuzhi',
      ink: { color: '#3b2f22' },
      paper: { preset: 'jiuzhi', color: '#e8dcc0', texture: 0.58, stains: 0.50, vignette: 0.22 },
      frame: { style: 'double', width: 1, color: '#7a5a3a', inset: 0.052, grid: 'columns+edges', gridOpacity: 0.3, corners: false },
      type: { titleScale: 1.48, colGap: 0.8, lineGap: 1.8, punctAlign: 'right-up' },
    },
  },
  {
    id: 'songyan',
    name: '松烟',
    patch: {
      theme: 'songyan',
      ink: { color: '#2b2b2b' },
      paper: { preset: 'subai', color: '#f3f0e9', texture: 0.16, stains: 0.10, vignette: 0.08 },
      frame: { style: 'none', width: 1, color: '', inset: 0.045, grid: 'none', gridOpacity: 0.14, corners: false },
      type: { titleScale: 1.34, colGap: 0.96, lineGap: 1.92, punctAlign: 'right-up' },
    },
  },
];

export const SAMPLES = [
  {
    id: 'jingyesi',
    name: '静夜思 · 李白',
    title: '静夜思',
    author: '唐·李白',
    body: '床前明月光，疑是地上霜。\n举头望明月，低头思故乡。',
    signature: '',
  },
  {
    id: 'jiangxue',
    name: '江雪 · 柳宗元',
    title: '江雪',
    author: '唐·柳宗元',
    body: '千山鸟飞绝，万径人踪灭。\n孤舟蓑笠翁，独钓寒江雪。',
    signature: '',
  },
  {
    id: 'guanque',
    name: '登鹳雀楼 · 王之涣',
    title: '登鹳雀楼',
    author: '唐·王之涣',
    body: '白日依山尽，黄河入海流。\n欲穷千里目，更上一层楼。',
    signature: '',
  },
  {
    id: 'shanjv',
    name: '山居秋暝 · 王维',
    title: '山居秋暝',
    author: '唐·王维',
    body: '空山新雨后，天气晚来秋。\n明月松间照，清泉石上流。\n竹喧归浣女，莲动下渔舟。\n随意春芳歇，王孙自可留。',
    signature: '',
  },
  {
    id: 'shuidiao',
    name: '水调歌头 · 苏轼',
    title: '水调歌头·明月几时有',
    author: '宋·苏轼',
    body: '明月几时有？把酒问青天。\n不知天上宫阙，今夕是何年。\n我欲乘风归去，又恐琼楼玉宇，高处不胜寒。\n起舞弄清影，何似在人间。\n转朱阁，低绮户，照无眠。\n不应有恨，何事长向别时圆？\n人有悲欢离合，月有阴晴圆缺，此事古难全。\n但愿人长久，千里共婵娟。',
    signature: '',
  },
  {
    id: 'xilinbi',
    name: '题西林壁 · 苏轼',
    title: '题西林壁',
    author: '宋·苏轼',
    body: '横看成岭侧成峰，远近高低各不同。\n不识庐山真面目，只缘身在此山中。',
    signature: '',
  },
];

export function findSample(id) {
  return SAMPLES.find((s) => s.id === id) || SAMPLES[0];
}

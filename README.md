# 墨笺 · 诗笺排版

<p align="center">
  <a href="https://github.com/Dh-atomheart/mojian/blob/main/samples/%E9%9D%99%E5%A4%9C%E6%80%9D-%E7%AB%96%E6%8E%92.png"><img src="https://raw.githubusercontent.com/Dh-atomheart/mojian/main/docs/preview/jingyesi-vertical.jpg" width="420" alt="静夜思 · 竖排样张"></a>
</p>

<p align="center">
  <b>输入诗文，一键排成竖排或横排的诗笺图片。</b><br>
  离线、免安装、单文件 15 MB，排版细节按中文排版的规矩来。
</p>

<p align="center">
  <a href="https://github.com/Dh-atomheart/mojian/releases/latest"><img src="https://img.shields.io/github/v/release/Dh-atomheart/mojian?label=下载&color=1f6feb" alt="release"></a>
  <img src="https://img.shields.io/badge/平台-Windows%2010%2F11-4a6fa5" alt="platform">
  <img src="https://img.shields.io/badge/许可-MIT-3d8b57" alt="license">
  <a href="https://github.com/Dh-atomheart/mojian/actions/workflows/tests.yml"><img src="https://github.com/Dh-atomheart/mojian/actions/workflows/tests.yml/badge.svg?branch=main" alt="tests"></a>
</p>

<p align="center">
  中文 ｜ <a href="README.en.md">English</a>
</p>

---

## 这是什么

一个离线的桌面小工具：左边输入标题、作者、正文、落款，右边立刻排成一张笺纸，导出 PNG / JPG。

内置字体是 **匯文明朝體**，自带铅印时代的油墨毛边；纸纹默认是程序化生成的宣纸、旧纸、素白、竹青、夜读，不是贴图，也可以导入自己的照片或扫描纸样当背景。全部渲染在本地完成，不联网、不登录、不上传。

它和「诗词卡片生成器」的区别只有一句话：**竖排不是把文字转 90 度**，而是一层自己写的逐字网格排版引擎。

## 样张

<p align="center">
  <a href="https://github.com/Dh-atomheart/mojian/blob/main/samples/%E9%9D%99%E5%A4%9C%E6%80%9D-%E7%AB%96%E6%8E%92.png"><img src="https://raw.githubusercontent.com/Dh-atomheart/mojian/main/docs/preview/jingyesi-vertical.jpg" height="440" alt="静夜思 · 竖排"></a>
  <a href="https://github.com/Dh-atomheart/mojian/blob/main/samples/%E8%BF%98%E5%8E%9F%E4%BD%9C%E7%94%A8.png"><img src="https://raw.githubusercontent.com/Dh-atomheart/mojian/main/docs/preview/huanyuanzuoyong-portrait.jpg" height="440" alt="还原作用 · 横排"></a>
</p>

<p align="center"><sub><b>静夜思</b> · 李白　竖排 3:4 · 素笺　　｜　　<b>还原作用</b> · 穆旦　横排 9:16 · 朱墨双线</sub></p>

<p align="center">
  <a href="https://github.com/Dh-atomheart/mojian/blob/main/samples/%E8%BF%98%E5%8E%9F%E4%BD%9C%E7%94%A8-%E7%9B%B4%E6%8E%92.png"><img src="https://raw.githubusercontent.com/Dh-atomheart/mojian/main/docs/preview/huanyuanzuoyong-vertical.jpg" height="300" alt="还原作用 · 直排"></a>
  <a href="https://github.com/Dh-atomheart/mojian/blob/main/samples/%E5%8F%A3%E4%BE%9B-%E7%B9%81%E4%BD%93.png"><img src="https://raw.githubusercontent.com/Dh-atomheart/mojian/main/docs/preview/kougong-traditional.jpg" height="300" alt="口供 · 直排繁体"></a>
</p>

<p align="center"><sub><b>还原作用</b> · 直排 16:9 · 素白　　｜　　<b>口供</b> · 闻一多　直排繁体 16:9 · 旧纸</sub></p>

<p align="center">
  <a href="https://github.com/Dh-atomheart/mojian/blob/main/samples/%E5%8F%A3%E4%BE%9B_%E9%97%BB%E4%B8%80%E5%A4%9A.png"><img src="https://raw.githubusercontent.com/Dh-atomheart/mojian/main/docs/preview/kougong-portrait.jpg" height="420" alt="口供 · 横排"></a>
</p>

<p align="center"><sub><b>口供</b> · 闻一多　横排 9:16 · 素白</sub></p>

> 点击任一样张可看原图（`samples/`）。想自己复现，见下文「验收」。

## 排版上做了什么

中文竖排的难点不在「能竖着排」，而在标点、断列、留白这些细节。墨笺按 W3C《中文排版需求》（clreq）实测实现，逐条覆盖与取舍写在 [`docs/CLREQ-CONFORMANCE.md`](docs/CLREQ-CONFORMANCE.md)。

- **按句读断列**：先按 `，。！？；：` 切句，只在句界处换列，一列里能装几句就装几句；句子比一列还长才退回按字切。词的长句不会再被切成「琼楼玉宇，高 / 处不胜寒」。同样画幅下，按句断列能排的字号比按字硬切更大（水调歌头节选：75px vs 61px）。
- **标点挤压**：连续标点（`。」`、`！？`、`？——`）收紧到一个到半个字幅，列末标点只算到墨迹末端。挤压量不是查表，而是「目标落点 ∓ 该字形实测墨迹半径」，换字体后松紧自动跟着变。另有「标点半格」「不挤压」两档。
- **竖排标点方向**：左开号的墨迹在字格下侧、右闭号在上侧，都朝引文收拢——这个位置是对系统竖排字体逐字量出来再定回来的，不是按横排直觉猜的。
- **墨迹校准**：内置字体没有 `vert` 竖排字形，所以标点落点全靠离屏扫描字形 alpha 包围盒，再把墨迹中心对到目标位；字体自带的竖排形（`﹁﹂︵︶︽︾`）存在时直接用，缺字才旋转。
- **网格量化**：列高量化到整格、横排行长量化到整字、列坐标取整；字号用二分搜索取最大可行整数号（8–9 次试排）。
- **西文与数字**：中文与西文之间留 1/4 字空，数字串、小数、百分号不拆；竖排支持整段旋转、逐字直立、数字压一格（縦中横）。

## 功能

**排版**

- 横排（居中）/ 传统直排（自上而下、自右向左）；标题在最右列，词牌与题在间隔号处分列。
- 标点：显示 / 隐藏；竖排「右上（大陆规范）」与「居中（台港雅致）」两地区样式；竖排可选把弯引号转成「」。
- 挤压三档、列末悬挂开关、西文竖排三档、中西 1/4 字空开关。
- 整块诗文可 50%–150% 缩放；在预览上直接拖动即可移动整块文字，界格与乌丝栏跟随，双击或「文字复位」归位。
- 自动取最大合适字号，长文自动缩小并提示。

**纸面**

- 六种纸：生宣、熟宣、旧纸、素白、竹青、夜读；纸纹、做旧斑驳、暗角可调，可「换一次纸纹」。
- 可导入自定义背景图（PNG / JPG / WebP）：填充裁切、完整显示、拉伸铺满、平铺重复四种适配，图片不透明度与纸色蒙版可调；图片存在本机浏览器数据库，不写入配置、不上传。
- 单线 / 双线边框、线宽与内缩、四角角饰；竖排乌丝栏、横排信笺线，浓度可调。
- 八种墨色（墨、朱砂、黛、藏青、赭、金、松烟…）与任意取色。

**导出与日常**

- 六套主题（素笺、朱墨、青简、夜读、旧纸、松烟）与随机「换一版」。
- 画幅：竖幅 3:4、手机壁纸 9:16、方图 1:1、横幅 8:5、A4 300dpi、自定义；导出按目标像素重绘，不放大位图。
- 落款一键插入干支年与节令；也可从 **模板** 里选「岁次·月令」「岁次·节气」「干支·月令」「农历日期」「公历」五款时间写法。
- 批量导出：一次排版多首诗，导出到指定文件夹。
- 可载入本地 OTF / TTF 字体，选择是否记住。
- 快捷键 `Ctrl + Enter` 生成图片，`Esc` 关闭弹窗；所有设置自动保存在本机。

## 下载与运行

到 [Releases](https://github.com/Dh-atomheart/mojian/releases/latest) 下载 `mojian-v0.2.1-windows-x64.exe`，双击即可，免安装。

- 需要 Windows 10/11 与系统自带的 WebView2 运行库（新版 Windows 已内置）。
- 首次启动会在同目录或临时目录释放资源；不写注册表、不联网。
- 配置保存在本机 `localStorage`，换一台机器不会同步。

## 使用说明

### 画幅

内置竖幅 3:4、手机壁纸 9:16、方图、横幅 8:5、A4 300dpi 与自定义尺寸。想发朋友圈用 3:4，想当壁纸用 9:16，想打印用 A4。

### 背景图

在「纸面 → 背景图」选一张本地图片，它会盖在程序化纸纹之上。默认「填充裁切」铺满画幅并裁掉多余部分；「完整显示」保留整张图、露出纸边；「拉伸铺满」不保比例；「平铺重复」适合小图案或纹理。图片不透明度调到 0 可以暂时隐藏；纸色蒙版会把照片往当前纸色上压，用来保证墨字可读。图片保存在本机浏览器数据库（IndexedDB），不写进 localStorage，也不会上传。

### 竖排与标点

- 文字自上而下，列自右向左；标题在最右列，落款在正文左侧靠底。
- **断列依据**：默认「按句读断列」；切「整行满排」则按列高填满，可能在句中断开——适合散文式长段。
- **标点挤压**：默认「相邻挤压」，只处理连续标点与列末收尾，正文里的单个逗号仍占一格；「标点半格」是刻本式的紧凑排法。
- 竖排标点位置有「右上」「居中」两种，对应大陆与台港的排法差异；弯引号可自动转成「」。
- 标点不落列首、开括号不落列尾；挤不下时把前一个字连同标点一起带到下一列（先挤进、后推出）。

### 文本块

「版式 → 整体缩放」把整块诗文（标题、作者、正文、落款）按 50%–150% 缩放，围绕版心中心收放。位置不用滑杆：直接在右侧预览上按住拖动，整块文字会跟着指针走，界格与竖排乌丝栏一起移动，外框与纸面不动；双击预览或点「文字复位」回到居中 100%。缩放与偏移随设置保存，导出按同一变换重绘。

### 落款时间

「内容 → 落款」右侧的 **模板** 按钮会按当天日期列出五条：`岁次丙午孟冬`（月令）、`岁次丙午小雪`（节气）、`丙午年孟冬`（月令·简）、`丙午年十月廿八`（农历）、`二〇二六年冬`（公历）。点一条即插入，再补上姓名与「书」即可。干支按农历年计算，月令按农历月（正月孟春、八月仲秋、十月孟冬）；闰月写作「闰六月」。节气按太阳视黄经实时求交节时刻，取当前所处节气，不查预置表；交节当天会换成新节气。所有模板都只插时间，不预填姓名，避免与已有落款打架。

### 批量导出

在「字体与高级 → 批量导出多首」中，用一行 `---` 分隔每首诗：

```
静夜思
唐·李白
床前明月光，疑是地上霜。
举头望明月，低头思故乡。
---
江雪
唐·柳宗元
千山鸟飞绝，万径人踪灭。
孤舟蓑笠翁，独钓寒江雪。
```

第一行为标题；第二行若较短且无标点，会识别为作者；其余为正文。可先点「解析预览」核对。

## 从源码构建

前置：Node.js 20+、Rust 1.77+（MSVC 工具链）、WebView2。

```bash
# 组装前端资源（把 font/匯文明朝體.otf 复制为 build/dist/font/Huiwen.otf）
npm run dist

# 编译桌面程序（便携版，无安装器）
cd src-tauri && cargo build --release
# 产物：src-tauri/target/release/mojian.exe
```

也可以一步完成：`npm run build`。

### 浏览器预览（开发）

```bash
npm run serve
# 打开 http://127.0.0.1:8770
```

浏览器模式没有原生保存对话框，会退回浏览器下载；正式使用请用 exe。

## 验收

排版质量靠断言和样张，不靠肉眼。

```bash
node tests/layout.test.mjs      # 17 项：列序、标点定位、避头尾、界格、落款、小标题、文本块
node tests/typeset.test.mjs     # 22 项：挤压、句读断列、网格、字号、悬挂、竖排形、縦中横
node tests/batch.test.mjs       # 6 项：批量解析、文件名、干支与节令
node tests/date.test.mjs        # 5 项：农历、月令、节气与时间模板
node tests/solar.test.mjs       # 4 项：节气顺序、黄经、交节时刻与当前节气
node tests/backdrop.test.mjs    # 10 项：背景图适配计算、绘制、蒙版与不透明度
node tests/backdrop-store.test.mjs  # 2 项：IndexedDB 存取与失败降级
node tools/screenshot.mjs       # 17 张样张 → build/shots/（需要本机 Chrome / Edge）
python tools/make-previews.py   # 由 samples/ 重新生成 README 预览图
```

共 66 项断言，另有一张 clreq 覆盖表（[`docs/CLREQ-CONFORMANCE.md`](docs/CLREQ-CONFORMANCE.md)）逐条写明「已符合 / 有意偏离 / 未做」。

## 目录

```
app/                 前端源码（原生 ES Modules，无打包器）
  js/layout.js       纯排版引擎（可单测）：挤压、断列、网格、字号
  js/linebreak.js    句读切分与组列
  js/punct.js        标点分类、目标位、可压留白、竖排形
  js/font.js         字体加载、度量、标点墨迹校准、cmap 查字
  js/date.js         干支、农历与落款时间模板
  js/solar.js        二十四节气交节时刻
  js/renderer.js     Canvas 绘制
  js/paper.js        程序化纸纹
  js/backdrop.js     背景图适配与绘制（可单测）
  js/backdrop-store.js 背景图 IndexedDB 存取
  js/export.js       导出与批量
  js/main.js         界面与事件
docs/                同类项目调研、clreq 覆盖与取舍、README 预览图
font/                原始字体
samples/             全尺寸样张
src-tauri/           Tauri v2 桌面壳与 Rust 命令
tests/               node:test 单元测试
tools/               构建、预览、图标、截图、预览图脚本
```

## 致谢

### 匯文明朝體（Huiwen-mincho）

内置字体由 **特里王** 制作并免费授权，这套字几乎决定了墨笺的气质。

- 字体发布与授权说明：<https://zhuanlan.zhihu.com/p/344103391>
- 作者知乎主页：<https://www.zhihu.com/people/wang-ting-rui-61>

授权要点（据作者发布页）：可免费用於印刷、显示、嵌入电子文档与设备；可自由转发；可作为更大规模套装软件的一部分销售；**不可单独把字体文件作为商品转卖**；可用于开发新字体。该字体以 Oradano 明朝为骨架。

> 本项目原样打包该字体（`font/匯文明朝體.otf`），未修改字形。二次分发本项目时，请保留上述署名与授权说明，详见 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。

### 其他

- 桌面外壳：[Tauri 2](https://tauri.app/)
- 规则参考：W3C [《中文排版需求》clreq](https://w3c.github.io/clreq/)、[luatex-cn](https://github.com/open-guji/luatex-cn)、[vRain](https://github.com/shanleiguang/vRain)、[提椠 tiqian](https://github.com/tiqian-cjk/tiqian)、[赫蹏 heti](https://github.com/sivan/heti)
- 同类项目调研笔记：[`docs/同类项目排版调研.md`](docs/同类项目排版调研.md)

## 授权

代码以 [MIT](LICENSE) 许可发布，可自由修改与商用。**内置字体不适用 MIT**，其授权以上文「致谢」中的作者声明为准。

## English

A short English overview lives in [README.en.md](README.en.md). In one line: *an offline Chinese poetry-card composer with a hand-written vertical typesetting engine — punctuation squeezing, clause-aware column breaking, ink-metric calibration, and procedural paper — exporting PNG/JPG from a 16 MB portable Windows app.*

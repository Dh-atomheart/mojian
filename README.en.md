<p align="center">
  <img src="docs/preview/logo.png" width="96" height="96" alt="Mojian · round seal logo">
</p>

<h1 align="center">Mojian · Chinese Poetry Cards</h1>

<p align="center">
  <b>Type a poem, get a printable Chinese stationery card — vertical or horizontal.</b><br>
  Offline. Portable. A 15 MB single executable with real vertical typesetting under the hood.
</p>

<p align="center">
  <a href="https://github.com/Dh-atomheart/mojian/releases/latest"><img src="https://img.shields.io/github/v/release/Dh-atomheart/mojian?label=download&color=1f6feb" alt="release"></a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-4a6fa5" alt="platform">
  <img src="https://img.shields.io/badge/license-MIT-3d8b57" alt="license">
  <a href="https://github.com/Dh-atomheart/mojian/actions/workflows/tests.yml"><img src="https://github.com/Dh-atomheart/mojian/actions/workflows/tests.yml/badge.svg?branch=main" alt="tests"></a>
</p>

<p align="center">
  <a href="README.md">中文</a> ｜ English
</p>

---

## What it is

A small offline desktop tool. Type a title, author, body and signature on the left; the right side renders a paper card instantly. Export PNG or JPG.

The bundled typeface is **Huiwen-mincho (匯文明朝體)**; the paper (xuan paper, aged paper, plain white, bamboo green, night reading) is generated procedurally instead of being a texture pack — or you can import your own photo or scanned paper as a backdrop. Everything renders locally — no network, no account, no uploads.

The one-line difference from generic "poetry card generators": **vertical text is not rotated text.** Mojian ships its own glyph-grid layout engine.

## Gallery

**9:16 · phone wallpaper**

<p align="center">
  <a href="samples/江雪-9x16.png"><img src="docs/preview/jiangxue-9x16.jpg" width="270" alt="Jiang Xue · 9:16"></a>
  <a href="samples/又判爭貓兒狀-9x16.png"><img src="docs/preview/maoer-9x16.jpg" width="270" alt="You Pan Zheng Mao Er Zhuang · 9:16"></a>
</p>

<p align="center"><sub><b>江雪</b> · Liu Zongyuan　9:16 · custom backdrop　　|　　<b>又判爭貓兒狀</b> · Pei Xu　9:16 · custom backdrop</sub></p>

**16:9 · landscape**

<p align="center">
  <a href="samples/还原作用-直排.png"><img src="docs/preview/huanyuanzuoyong-16x9.jpg" width="420" alt="Huan Yuan Zuo Yong · 16:9"></a>
  <a href="samples/口供-繁体.png"><img src="docs/preview/kougong-16x9.jpg" width="420" alt="Kou Gong · 16:9"></a>
</p>

<p align="center"><sub><b>还原作用</b> · vertical 16:9　　|　　<b>口供</b> · Wen Yiduo　traditional Chinese, vertical 16:9</sub></p>

> Click any sample to open the full-size file in `samples/`.

## What the typesetting actually does

The hard part of Chinese vertical text is not "stack glyphs downward" — it is punctuation, column breaking and white space. The rules follow W3C [clreq](https://w3c.github.io/clreq/); the per-rule coverage and trade-offs are documented in [`docs/CLREQ-CONFORMANCE.md`](docs/CLREQ-CONFORMANCE.md) (Chinese).

- **Clause-aware columns.** Text is split at `，。！？；：` first; columns break only at clause boundaries and hold as many whole clauses as fit. A long lyric line is no longer cut mid-clause. At the same canvas size this also yields larger type than hard-wrapping by character count (75 px vs 61 px on a 40-character sample).
- **Punctuation squeezing.** Consecutive punctuation (`。」`, `！？`, `？——`) closes up to one-and-a-half or one em, and a column-final mark only counts up to its ink. The amount is not a lookup table: it is derived from *target position ∓ the glyph's measured ink radius*, so it follows any font. Two more modes: half-width dots, and no squeezing at all.
- **Vertical bracket orientation.** Opening marks carry ink toward the bottom of their cell, closing marks toward the top — both lean into the quoted text. These positions were measured glyph-by-glyph from real vertical fonts rather than guessed from horizontal intuition.
- **Ink calibration.** The bundled font has no `vert` forms, so punctuation placement comes from scanning each glyph's alpha bounding box and aligning its ink centre to a target. When a font does provide vertical forms (`﹁﹂︵︶︽︾`), they are used directly; otherwise the glyph is rotated.
- **Grid quantization.** Column height quantizes to whole cells, horizontal line length to whole ems, column coordinates snap to integers; the type size is found by binary search over integers (8–9 trial layouts).
- **Latin and numbers.** A quarter em between CJK and Latin, no breaking inside number runs; three vertical modes for Latin: rotate the run, upright per cell, or squeeze digits into one cell (縦中横).

## Features

- Horizontal or traditional vertical (top-to-bottom, right-to-left) layout; title in the rightmost column; `词牌·题` titles split at the interpunct.
- Punctuation: show / hide; vertical "upper-right" (mainland) and "centred" (Taiwan/HK) placement; optional curly-quote substitution.
- Three squeezing modes, optional hanging punctuation, three Latin orientations, CJK–Latin spacing toggle.
- Scale the whole text block 50–150% and drag it directly on the preview; column rules follow the text while the frame and paper stay fixed.
- Automatic maximum type size with a warning when the text still overflows.
- Six paper presets, adjustable grain / stains / vignette, re-rollable noise seed; single or double frame, corner ornaments, vertical column rules.
- Import a custom backdrop (PNG / JPG / WebP): cover, contain, stretch or tile fitting, with adjustable image opacity and a paper-colour wash; the image is kept in the local browser database, never in settings and never uploaded.
- Six themes, eight ink colours, arbitrary colour picking.
- Canvases: 3:4, 9:16, 1:1, 8:5, A4 at 300 dpi, custom; export re-renders at target pixels instead of upscaling.
- One-click sexagenary year (干支) and season for the signature, plus five restrained date templates (month order, solar term, lunar date, Gregorian); batch export of many poems; local OTF/TTF loading.
- `Ctrl + Enter` to generate, `Esc` to close dialogs; settings persist locally.

## Download

Grab `mojian-v0.2.2-windows-x64.exe` from [Releases](https://github.com/Dh-atomheart/mojian/releases/latest). No installer, no registry writes, no network access. Requires Windows 10/11 with the built-in WebView2 runtime.

## Build from source

Prerequisites: Node.js 20+, Rust 1.77+ (MSVC toolchain), WebView2.

```bash
npm run dist                    # assemble front-end assets into build/dist
cd src-tauri && cargo build --release
# output: src-tauri/target/release/mojian.exe
# or just: npm run build
```

Browser preview during development: `npm run serve` → <http://127.0.0.1:8770>.

## Tests

```bash
node tests/layout.test.mjs      # 18 assertions
node tests/typeset.test.mjs     # 22 assertions
node tests/batch.test.mjs       # 6 assertions
node tests/date.test.mjs        # 5 assertions: lunar date, month order, time templates
node tests/solar.test.mjs       # 4 assertions: solar terms, longitude, current term
node tests/backdrop.test.mjs    # 10 assertions: backdrop fitting, drawing, wash
node tests/backdrop-store.test.mjs  # 2 assertions: IndexedDB persistence and fallback
node tools/screenshot.mjs       # 17 reference renders → build/shots/
python tools/make-previews.py   # regenerate README previews and logo from samples/
```

67 assertions in total, plus the clreq coverage matrix. CI runs the seven test files on every push.

## Credits

### Huiwen-mincho (匯文明朝體)

The bundled typeface was made and freely licensed by **特里王 (Wang Tingrui)**. Most of Mojian's texture comes from it.

- Release and licence notes: <https://zhuanlan.zhihu.com/p/344103391>
- Author's profile: <https://www.zhihu.com/people/wang-ting-rui-61>

Licence summary (from the author's release page): free to use for printing, display and embedding in documents and devices; free to redistribute; may be sold as part of a larger software package; **the font file itself may not be resold as a product**; may be used to develop new typefaces. The design is based on the Oradano Mincho skeleton.

> The font is bundled unmodified (`font/匯文明朝體.otf`). If you redistribute this project, keep the attribution and licence notice — see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

### Others

- Desktop shell: [Tauri 2](https://tauri.app/)
- Rules and prior art: W3C [clreq](https://w3c.github.io/clreq/), [luatex-cn](https://github.com/open-guji/luatex-cn), [vRain](https://github.com/shanleiguang/vRain), [tiqian](https://github.com/tiqian-cjk/tiqian), [heti](https://github.com/sivan/heti)
- Survey notes (Chinese): [`docs/同类项目排版调研.md`](docs/同类项目排版调研.md)

## Licence

Code is [MIT](LICENSE) licensed. **The bundled font is not covered by MIT** — its terms are the author's, as summarised above.

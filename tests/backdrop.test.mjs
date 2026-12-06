import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp01, drawBackdrop, fitRect, normalizeFit, setBackdropImage,
} from '../app/js/backdrop.js';

function near(actual, expected, label) {
  assert.ok(
    Math.abs(actual - expected) < 1e-6,
    `${label}: 期望 ${expected}，实际 ${actual}`,
  );
}

function recordCtx() {
  const calls = { drawImage: [], fillRect: [], gradients: 0 };
  const ctx = {
    globalAlpha: 1,
    fillStyle: '',
    save() {},
    restore() {},
    drawImage(...args) {
      calls.drawImage.push({ args, alpha: this.globalAlpha });
    },
    fillRect(...args) {
      calls.fillRect.push({ args, alpha: this.globalAlpha, fillStyle: this.fillStyle });
    },
    createRadialGradient() {
      calls.gradients += 1;
      return { addColorStop() {} };
    },
  };
  return { ctx, calls };
}

test('cover：横图填满竖幅，左右溢出裁切', () => {
  const r = fitRect(4000, 2000, 800, 1000, 'cover');
  near(r.w, 2000, '宽');
  near(r.h, 1000, '高');
  near(r.x, -600, '水平居中');
  near(r.y, 0, '纵向对齐');
});

test('cover：竖图填满横幅，上下溢出裁切', () => {
  const r = fitRect(2000, 4000, 1000, 500, 'cover');
  near(r.w, 1000, '宽');
  near(r.h, 2000, '高');
  near(r.x, 0, '水平对齐');
  near(r.y, -750, '垂直居中');
});

test('contain：完整显示，留出纸面', () => {
  const r = fitRect(4000, 2000, 800, 800, 'contain');
  near(r.w, 800, '宽');
  near(r.h, 400, '高');
  near(r.x, 0, '水平居中');
  near(r.y, 200, '垂直居中');
});

test('stretch：忽略比例铺满画框', () => {
  const r = fitRect(4000, 2000, 800, 800, 'stretch');
  assert.deepEqual(r, { x: 0, y: 0, w: 800, h: 800 });
});

test('normalizeFit：未知模式回落 cover，tile 保留', () => {
  assert.equal(normalizeFit('nope'), 'cover');
  assert.equal(normalizeFit(undefined), 'cover');
  assert.equal(normalizeFit('tile'), 'tile');
  assert.equal(normalizeFit('contain'), 'contain');
});

test('clamp01：夹在 0 到 1 之间', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(2), 1);
  assert.equal(clamp01('0.35'), 0.35);
  assert.equal(clamp01('abc'), 0);
});

test('非法尺寸返回空矩形', () => {
  assert.deepEqual(fitRect(0, 100, 800, 800, 'cover'), { x: 0, y: 0, w: 0, h: 0 });
  assert.deepEqual(fitRect(100, 100, 0, 800, 'cover'), { x: 0, y: 0, w: 0, h: 0 });
});

test('drawBackdrop：cover 按画框绘制并叠纸色蒙版', () => {
  setBackdropImage({ naturalWidth: 1600, naturalHeight: 1000 });
  const { ctx, calls } = recordCtx();
  const state = {
    paper: {
      color: '#f6f1e6',
      vignette: 0.1,
      backdrop: { fit: 'cover', opacity: 0.8, wash: 0.25 },
    },
  };

  assert.equal(drawBackdrop(ctx, state, 1200, 1600), true);
  assert.equal(calls.drawImage.length, 1);
  const [img, x, y, w, h] = calls.drawImage[0].args;
  assert.equal(img.naturalWidth, 1600);
  near(x, -680, 'x');
  near(y, 0, 'y');
  near(w, 2560, 'w');
  near(h, 1600, 'h');
  near(calls.drawImage[0].alpha, 0.8, '图片不透明度');
  assert.ok(
    calls.fillRect.some((c) => c.fillStyle === '#f6f1e6' && Math.abs(c.alpha - 0.25) < 1e-9),
    '应以纸色和 25% 不透明度铺一层蒙版',
  );
  assert.ok(calls.fillRect.length >= 2, '蒙版与暗角都应落在图片之上');
  setBackdropImage(null);
});

test('drawBackdrop：不透明度为 0 时不绘制图片', () => {
  setBackdropImage({ naturalWidth: 800, naturalHeight: 600 });
  const { ctx, calls } = recordCtx();
  const state = { paper: { color: '#fff', vignette: 0, backdrop: { fit: 'cover', opacity: 0, wash: 0 } } };
  assert.equal(drawBackdrop(ctx, state, 800, 600), false);
  assert.equal(calls.drawImage.length, 0);
  setBackdropImage(null);
});

test('drawBackdrop：没有图片时直接返回 false', () => {
  setBackdropImage(null);
  const { ctx } = recordCtx();
  assert.equal(drawBackdrop(ctx, { paper: { backdrop: {} } }, 800, 600), false);
});

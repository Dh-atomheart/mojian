import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'app');
const dist = join(root, 'build', 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(src, dist, { recursive: true });

const fontSrc = join(root, 'font', '匯文明朝體.otf');
if (!existsSync(fontSrc)) {
  console.error('缺少字体文件:', fontSrc);
  process.exit(1);
}
mkdirSync(join(dist, 'font'), { recursive: true });
cpSync(fontSrc, join(dist, 'font', 'Huiwen.otf'));

console.log('前端资源已组装到', dist);

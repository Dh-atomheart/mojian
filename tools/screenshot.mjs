import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = path.resolve('build/dist');
const outDir = path.resolve('build/shots');
const port = Number(process.env.PORT || 8771);

const scenes = [
  { name: '01-vertical-xuan', query: 'scene=0&raw=1', w: 1200, h: 1600 },
  { name: '02-vertical-jiuzhi-hidden', query: 'scene=1&raw=1', w: 1200, h: 1600 },
  { name: '03-vertical-long-ci', query: 'scene=2&raw=1', w: 1200, h: 1600 },
  { name: '04-horizontal-landscape', query: 'scene=3&raw=1', w: 1600, h: 1000 },
  { name: '05-horizontal-night', query: 'scene=4&raw=1', w: 1200, h: 1600 },
  { name: '06-vertical-signature', query: 'scene=5&raw=1', w: 1200, h: 1600 },
  { name: '07-phone-wallpaper', query: 'scene=6&raw=1', w: 1080, h: 1920 },
  { name: '08-vertical-zhusha', query: 'scene=7&raw=1', w: 1200, h: 1600 },
  { name: '09-vertical-quotes', query: 'scene=8&raw=1', w: 1200, h: 1600 },
  { name: '10-horizontal-quotes', query: 'scene=9&raw=1', w: 1600, h: 1000 },
  { name: '11-vertical-a4', query: 'scene=10&raw=1', w: 2480, h: 3508 },
  { name: '12-vertical-punct', query: 'scene=11&raw=1', w: 1200, h: 1600 },
  { name: '13-vertical-western', query: 'scene=12&raw=1', w: 1200, h: 1600 },
  { name: '14-vertical-prose', query: 'scene=13&raw=1', w: 1920, h: 1080 },
  { name: '15-vertical-squeeze', query: 'scene=14&raw=1', w: 1200, h: 1600 },
  { name: '16-vertical-half', query: 'scene=15&raw=1', w: 1200, h: 1600 },
  { name: '17-vertical-hanging', query: 'scene=16&raw=1', w: 1200, h: 1600 },
];

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.otf': 'font/otf',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function findChrome() {
  const candidates = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent((req.url || '/').split('?')[0]);
      const file = path.join(root, url === '/' ? 'index.html' : url);
      if (!file.startsWith(root)) {
        res.writeHead(403);
        res.end();
        return;
      }
      fs.readFile(file, (err, buf) => {
        if (err) {
          res.writeHead(404);
          res.end('not found');
          return;
        }
        res.writeHead(200, {
          'Content-Type': types[path.extname(file)] || 'application/octet-stream',
          'Cache-Control': 'no-store',
          'Content-Length': buf.length,
        });
        res.end(buf);
      });
    });
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

function shoot(chrome, scene) {
  const out = path.join(outDir, scene.name + '.png');
  const url = `http://127.0.0.1:${port}/?${scene.query}`;
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${scene.w},${scene.h}`,
    '--virtual-time-budget=25000',
    `--screenshot=${out}`,
    url,
  ];
  return new Promise((resolve, reject) => {
    const child = spawn(chrome, args, { stdio: 'ignore' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0 && fs.existsSync(out)) resolve(out);
      else reject(new Error(`${scene.name} 截图失败（exit ${code}）`));
    });
  });
}

const chrome = findChrome();
if (!chrome) {
  console.error('未找到 Chrome/Edge，可用 CHROME 环境变量指定路径。');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });
const server = await serve();
console.log('预览服务已启动，开始渲染', scenes.length, '个场景…');

for (const scene of scenes) {
  process.stdout.write(`  ${scene.name} … `);
  try {
    const out = await shoot(chrome, scene);
    console.log('ok', path.relative(process.cwd(), out));
  } catch (err) {
    console.log('失败');
    console.error(err.message);
  }
}

server.close();
console.log('完成，输出目录：', path.relative(process.cwd(), outDir));

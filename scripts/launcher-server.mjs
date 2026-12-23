import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const singleFile = path.join(rootDir, '冬日水晶球童话圣诞树.html');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
};

function createServer() {
  return http.createServer((req, res) => {
    const reqUrl = (req.url || '/').split('?')[0];
    if ((reqUrl === '/' || reqUrl === '/index.html') && fs.existsSync(singleFile)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(singleFile).pipe(res);
      return;
    }

    const rel = reqUrl === '/' ? 'index.html' : reqUrl.replace(/^\/+/, '');
    const fullPath = path.resolve(distDir, rel);
    if (!fullPath.startsWith(distDir) || !fs.existsSync(fullPath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(fullPath).pipe(res);
  });
}

function listenWithFallback(port) {
  const server = createServer();
  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE' && port < 5200) {
      listenWithFallback(port + 1);
    } else {
      console.error('启动失败:', err);
      process.exit(1);
    }
  });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}/`;
    console.log('');
    console.log('  ================================================');
    console.log('     冬日水晶球童话 · 3D 交互圣诞树 已启动');
    console.log(`     访问地址: ${url}`);
    console.log('     提示: 关闭本窗口即可停止服务');
    console.log('  ================================================');
    console.log('');
    if (process.platform === 'win32' && !process.argv.includes('--no-open')) {
      exec(`start "" "${url}"`);
    }
  });
}

listenWithFallback(5178);

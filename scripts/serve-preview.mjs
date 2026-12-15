#!/usr/bin/env bun
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeBasePath, withBase } from '../src/lib/base-path.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', 'dist');
const port = Number(process.env.PORT ?? 4321);
const host = process.env.PREVIEW_HOST ?? '127.0.0.1';
const base = normalizeBasePath(process.env.BASE_PATH ?? '/');
const basePrefix = base === '/' ? '' : base;
let swBump = 0;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

async function sendFile(res, filePath, status = 200) {
  const data = await readFile(filePath);
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(status, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': filePath.endsWith('sw.js') ? 'no-cache' : 'no-cache',
  });
  res.end(data);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    let pathname = decodeURIComponent(url.pathname);

    if (pathname === withBase(base, '__bump-sw')) {
      swBump += 1;
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(String(swBump));
      return;
    }

    if (basePrefix && pathname !== basePrefix && !pathname.startsWith(`${basePrefix}/`)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    if (basePrefix) pathname = pathname.slice(basePrefix.length) || '/';

    if (pathname === '/sw.js') {
      const swPath = path.join(root, 'sw.js');
      const data = (await readFile(swPath, 'utf8')) + `\n// preview bump ${swBump}\n`;
      res.writeHead(200, {
        'Content-Type': MIME['.js'],
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      });
      res.end(data);
      return;
    }

    const relative = pathname.replace(/^\/+/, '');
    let filePath = path.join(root, relative);
    if (!filePath.startsWith(root)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    try {
      const info = await stat(filePath);
      if (info.isDirectory()) filePath = path.join(filePath, 'index.html');
      await sendFile(res, filePath);
      return;
    } catch {
      // SPA fallback for extensionless routes.
      const hasExtension = path.extname(relative) !== '';
      if (!hasExtension) {
        await sendFile(res, path.join(root, 'index.html'));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    }
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end(String(error));
  }
});

server.listen(port, host, () => {
  console.log(`preview server: http://${host}:${port}${basePrefix}/`);
});

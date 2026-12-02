#!/usr/bin/env node
/**
 * Tiny static development server for game/.
 *
 * Usage:
 *   node serve.ts
 * then open http://localhost:8080
 *
 * Optional: --port <n> (integer 1..65535, otherwise 8080).
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_PORT = 8080;

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function parsePort(argv: string[]): number {
  const index = argv.indexOf('--port');
  if (index === -1) return DEFAULT_PORT;
  const raw = argv[index + 1];
  if (raw === undefined) return DEFAULT_PORT;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 65535) return DEFAULT_PORT;
  return value;
}

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'game');
const port = parsePort(process.argv.slice(2));

function send(res: ServerResponse, status: number, body: string): void {
  res.writeHead(status, {
    'content-type': 'text/plain; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('allow', 'GET, HEAD');
    send(res, 405, 'Method Not Allowed\n');
    return;
  }

  const url = new URL(req.url ?? '/', 'http://localhost');

  let decoded: string;
  try {
    decoded = decodeURIComponent(url.pathname);
  } catch {
    send(res, 400, 'Bad Request\n');
    return;
  }

  const relative = path.posix.normalize(decoded).replace(/^\/+/, '');
  if (relative === '..' || relative.startsWith('../')) {
    send(res, 403, 'Forbidden\n');
    return;
  }

  let absolute = path.join(root, relative);
  if (absolute !== root && !absolute.startsWith(root + path.sep)) {
    send(res, 403, 'Forbidden\n');
    return;
  }

  let info;
  try {
    info = await stat(absolute);
  } catch {
    send(res, 404, 'Not Found\n');
    return;
  }

  if (info.isDirectory()) {
    absolute = path.join(absolute, 'index.html');
    try {
      info = await stat(absolute);
    } catch {
      send(res, 404, 'Not Found\n');
      return;
    }
  }

  if (!info.isFile()) {
    send(res, 404, 'Not Found\n');
    return;
  }

  const contentType = MIME_TYPES[path.extname(absolute).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'content-type': contentType,
    'content-length': info.size,
    'cache-control': 'no-cache',
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = createReadStream(absolute);
  stream.on('error', () => {
    res.destroy();
  });
  stream.pipe(res);
}

const server = createServer((req, res) => {
  handle(req, res).catch(() => {
    if (!res.headersSent) send(res, 500, 'Internal Server Error\n');
    else res.destroy();
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`game/ is on http://localhost:${port}`);
});

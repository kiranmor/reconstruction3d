import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const executable = fileURLToPath(new URL(
  './engine/target/release/parallax-engine' + (process.platform === 'win32' ? '.exe' : ''), import.meta.url,
));
const limit = 16_777_216 * 4;

const engine: Connect.NextHandleFunction = (req, res, next) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname !== '/api/image') return next();
  const fail = (status: number, message: string) => {
    res.writeHead(status, { 'Content-Type': 'text/plain' }).end(message);
  };
  if (req.method !== 'POST' || req.headers['content-type'] !== 'application/octet-stream') {
    return fail(400, 'Expected a binary image operation.');
  }
  const { searchParams: params } = url;
  const operation = params.get('op');
  const width = Number(params.get('width'));
  const height = Number(params.get('height'));
  const size = width * height * 4;
  const edge = Number(params.get('edge') ?? 0);
  if (!operation || !['resize', 'grayscale', 'corners'].includes(operation)
    || !Number.isSafeInteger(width) || !Number.isSafeInteger(height)
    || width < 1 || height < 1 || size > limit
    || (operation === 'corners' && Math.max(width, height) > 1600)
    || (operation === 'resize' && (!Number.isInteger(edge) || edge < 1 || edge > 4096))
    || Number(req.headers['content-length']) !== size) {
    return fail(400, 'Invalid operation or image dimensions.');
  }
  const chunks: Buffer[] = [];
  let received = 0;
  req.on('error', () => res.destroy());
  req.on('data', (chunk: Buffer) => {
    received += chunk.length;
    if (received > size) req.destroy();
    else chunks.push(chunk);
  });
  req.on('end', () => {
    if (received !== size) return fail(400, 'Incomplete image data.');
    const child = execFile(executable, [operation, String(width), String(height), String(edge)], {
      encoding: 'buffer', maxBuffer: limit + 8, timeout: 20000, windowsHide: true,
    }, (error, stdout) => {
      if (res.destroyed) return;
      if (error) return fail(500, error.code === 'ENOENT'
        ? 'Local engine is missing. Run npm run engine.'
        : 'The local engine could not process this image.');
      res.writeHead(200, { 'Content-Type': operation === 'corners' ? 'application/json' : 'application/octet-stream' });
      res.end(stdout);
    });
    child.stdin?.on('error', () => { /* execFile reports process errors. */ });
    child.stdin?.end(Buffer.concat(chunks, size));
    res.on('close', () => { if (!res.writableEnded) child.kill(); });
  });
};
const localEngine: Plugin = {
  name: 'parallax-local-engine',
  configureServer(server) { server.middlewares.use(engine); },
  configurePreviewServer(server) { server.middlewares.use(engine); },
};
export default defineConfig({
  root: 'frontend', plugins: [react(), localEngine],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});

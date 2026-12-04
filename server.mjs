import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.mjs', ['app.mjs', 'text/javascript; charset=utf-8']],
  ['/src/workflow.mjs', ['src/workflow.mjs', 'text/javascript; charset=utf-8']],
  ['/src/privacy.mjs', ['src/privacy.mjs', 'text/javascript; charset=utf-8']],
  ['/src/knowledge.mjs', ['src/knowledge.mjs', 'text/javascript; charset=utf-8']],
]);

export function createPublicServer() {
  return createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'none'; img-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405, { Allow: 'GET, HEAD' }); response.end(); return; }
    const entry = files.get((request.url || '/').split('?')[0]);
    if (!entry) { response.writeHead(404); response.end(); return; }
    try {
      const bytes = await readFile(path.join(root, entry[0]));
      response.writeHead(200, { 'Content-Type': entry[1], 'Content-Length': bytes.length });
      response.end(request.method === 'HEAD' ? undefined : bytes);
    } catch { response.writeHead(500); response.end('Static file unavailable'); }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4180);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error('PORT 必须是1至65535之间的整数。');
  const server = createPublicServer();
  server.on('error', () => { console.error('无法启动，请检查端口是否被占用。'); process.exitCode = 1; });
  server.listen(port, '127.0.0.1', () => console.log('安澜公开版：http://127.0.0.1:' + port + '（材料只在页面内处理，不调用模型）'));
}

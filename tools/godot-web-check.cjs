// Serves dist/ and opens the Godot web build; fails on page errors or if the game never says it's ready.
// Usage: node tools/godot-web-check.cjs [screenshot.png] [url-path-and-query]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.png': 'image/png', '.pck': 'application/octet-stream' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]).replace(/^\/chicken-cart-/, '');
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
server.listen(8602, async () => {
  const shot = process.argv[2], url = 'http://localhost:8602/chicken-cart-/next/' + (process.argv[3] || '');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const logs = [], errors = [];
  p.on('console', (m) => logs.push(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(url);
  let ready = false;
  for (let i = 0; i < 90 && !ready; i++) { await p.waitForTimeout(1000); ready = logs.some((l) => l.includes('CHICKEN_CART_READY')); }
  await p.waitForTimeout(1500);
  if (shot) await p.screenshot({ path: shot });
  console.log('ready:', ready, 'errors:', JSON.stringify(errors));
  console.log(logs.filter((l) => /ERROR|error/.test(l)).slice(0, 10).join('\n'));
  await b.close(); server.close();
  process.exit(ready && errors.length === 0 ? 0 : 1);
});

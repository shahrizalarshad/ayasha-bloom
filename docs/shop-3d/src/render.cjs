#!/usr/bin/env node
// Usage:  node render.cjs <entry> [shot ...] [--size 1600x1000] [--out out]
//   <entry>  module basename in this folder without ".js" (w1 … w5, or any test-*.js you create)
//   shots    names declared by the module via finish({...}); default = all of them
// Writes out/<entry>-<shot>.png and prints one line per image. Exit code 1 if the page throws.
// Starts its own static server on a random port, so many renders can run at the same time.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = __dirname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.exr': 'application/octet-stream', '.hdr': 'application/octet-stream', '.css': 'text/css' };
const args = process.argv.slice(2); let size = [1600, 1000], outDir = 'out'; const pos = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--size') size = args[++i].split('x').map(Number); else if (args[i] === '--out') outDir = args[++i]; else pos.push(args[i]); }
const entry = pos[0], wanted = pos.slice(1);
if (!entry) { console.error('usage: node render.cjs <entry> [shot ...] [--size WxH] [--out dir]'); process.exit(2); }
(async () => {
  const server = http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!p.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(p, (err, buf) => { if (err) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(buf); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port, t0 = Date.now();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let failed = false;
  try {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
    page.setDefaultTimeout(900000);
    page.on('console', m => { const t = m.type(); if (t === 'error') { console.log('PAGE ERROR:', m.text()); } else if (t === 'warning' && !/GPU stall|WebGL: INVALID|GL Driver Message|willReadFrequently/.test(m.text())) console.log('page warning:', m.text().slice(0, 300)); else if (t === 'log') console.log('page log:', m.text().slice(0, 500)); });
    page.on('pageerror', e => { failed = true; console.log('PAGE EXCEPTION:', e.message); });
    await page.goto(`http://127.0.0.1:${port}/page.html?m=${encodeURIComponent(entry)}&w=${size[0]}&h=${size[1]}`);
    await page.waitForFunction(() => window.DONE || window.FAILED, null, { timeout: 900000 });
    const fail = await page.evaluate(() => window.FAILED || null);
    if (fail) { console.log('FAILED TO BUILD SCENE:\n' + fail); failed = true; }
    else {
      const all = await page.evaluate(() => window.SHOTS);
      const shots = wanted.length ? wanted : all;
      fs.mkdirSync(path.join(ROOT, outDir), { recursive: true });
      for (const s of shots) {
        if (!all.includes(s)) { console.log(`unknown shot "${s}" (module declares: ${all.join(', ')})`); failed = true; continue; }
        const ts = Date.now();
        await page.evaluate(n => window.renderShot(n), s);
        const file = path.join(outDir, `${entry}-${s}.png`);
        await page.screenshot({ path: path.join(ROOT, file), timeout: 300000 });
        const st = await page.evaluate(() => window.frameStats ? window.frameStats() : null);
        console.log(`ok ${file}  (${((Date.now() - ts) / 1000).toFixed(1)}s` + (st ? `, mean luminance ${st.lum}, blown-out white ${st.white}%, near-black ${st.black}%, draw calls ${st.calls}, triangles ${st.tris}` : '') + ')');
      }
    }
  } catch (e) { failed = true; console.log('RENDER SCRIPT ERROR:', e.message); }
  await browser.close(); server.close();
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  process.exit(failed ? 1 : 0);
})();

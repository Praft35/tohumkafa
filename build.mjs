// node build.mjs         -> tek dosyalık tohumkafa.html üretir
//                       ve telefonda bağlantıdan oynanan index.html + sw.js (modelleri assets/pack.bin'den indirir)
// node build.mjs serve   -> üretir ve http://localhost:5178 adresinde sunar (her yenilemede yeniden derler)
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

// Yalnız bağlantıdan açılan sürümde: ana ekran simgesi ve çevrimdışı çalışma
const APP = `<link rel="manifest" href="app/manifest.webmanifest"><link rel="apple-touch-icon" href="app/icon-180.png"><link rel="icon" href="app/icon-192.png"><script>navigator.serviceWorker?.register('sw.js').catch(() => {})</script>`;

async function make() {
  const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, legalComments: 'none' });
  const b64 = (f) => readFileSync('assets/ui/' + f).toString('base64'), uni = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC', 'latin-ext': 'U+0100-0130,U+0132-0151,U+0154-02FF,U+1E00-1EFF' };
  const css = [['Oyma', 400, 'oyma-%'], ['Grenze', 600, 'grenze-%-600'], ['Grenze', 900, 'grenze-%-900']].flatMap(([n, w, f]) => Object.entries(uni).map(([s, u]) => `@font-face{font-family:"${n}";font-weight:${w};src:url(data:font/woff2;base64,${b64(f.replace('%', s) + '.woff2')}) format("woff2");unicode-range:${u}}`)).join('\n');
  const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
  const page = readFileSync('src/page.html', 'utf8').replace('/*FONT*/', () => css);
  const pack = readFileSync('assets/pack.bin'), ver = createHash('sha1').update(pack).digest('hex').slice(0, 10), fill = (app, b64) => page.replace('<!--APP-->', app).replace('/*PACK*/', () => b64).replace('/*GAME*/', () => js.replaceAll('PACK_VERSION', ver));
  const html = fill('', pack.toString('base64')); writeFileSync('tohumkafa.html', html); writeFileSync('index.html', fill(APP, '')); writeFileSync('sw.js', readFileSync('src/sw.js', 'utf8').replace('PACK_VERSION', ver));
  return html;
}
const html = await make();
console.log(`tohumkafa.html: ${(html.length / 1024).toFixed(0)} KB`);
if (process.argv[2] === 'serve') createServer(async (q, s) => {
  if (q.url === '/test-bot.js') { s.writeHead(200, { 'content-type': 'text/javascript' }).end(readFileSync('test-bot.js')); return; }
  if (!q.url.match(/^\/(\?|$)/)) { s.writeHead(404).end(); return; }
  try { s.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(await make()); } catch (e) { s.end(String(e)); }
}).listen(5178, '127.0.0.1');

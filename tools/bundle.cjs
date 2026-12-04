// Rebuild the bundled site into classic/  ->  node tools/bundle.cjs
const fs = require('fs'), path = require('path');
const esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'classic');
const htmlPath = path.join(SRC, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const re = /<script([^>]*)src=["']([^"']+)["']([^>]*)>([\s\S]*?)<\/script>\s*/g;
const tags = []; let m;
while ((m = re.exec(html))) tags.push({ attrs: m[1] + m[3], src: m[2], full: m[0] });
const mods = [], classics = [];
for (const t of tags) {
  const clean = t.src.replace(/^\.\//, '').split('?')[0];
  if (!fs.existsSync(path.join(SRC, clean))) continue;
  (/type\s*=\s*["']module/.test(t.attrs) ? mods : classics).push(clean);
}
const stripQuery = { name: 'strip-query', setup(b) { b.onResolve({ filter: /.*/ }, a => {
  if (!a.path.startsWith('.') && !a.path.startsWith('/')) return null;
  const abs = path.resolve(a.resolveDir, a.path.split('?')[0]);
  return fs.existsSync(abs) ? { path: abs } : null; }); } };
const entry = path.join(SRC, '.entry.js');
fs.writeFileSync(entry, mods.map(s => 'import ' + JSON.stringify(path.join(SRC, s)) + ';').join('\n'));
esbuild.buildSync({ entryPoints: [entry], bundle: true, format: 'esm', target: ['es2020'], minify: true, outfile: path.join(SRC, 'game.bundle.js'), plugins: [stripQuery], logLevel: 'error' });
fs.unlinkSync(entry);
fs.writeFileSync(path.join(SRC, 'classic.bundle.js'), classics.map(s => '/* ' + s + ' */\n' + fs.readFileSync(path.join(SRC, s), 'utf8')).join('\n;\n'));
const TAGS = '<script src="classic.bundle.js"></script>\n<script type="module" src="game.bundle.js"></script>\n';
let injected = false;
const out = html.replace(re, () => { if (!injected) { injected = true; return TAGS; } return ''; });
fs.writeFileSync(htmlPath, out);
console.log('bundled ' + mods.length + ' modules + ' + classics.length + ' classic scripts');
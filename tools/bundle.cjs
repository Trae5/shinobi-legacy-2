// Rebuild the bundled site into classic/.  usage: node tools/bundle.cjs
// Keeps the unbundled HTML at classic/index.unbundled.html as the source of truth,
// so re-running after an upstream update never loses the original script list.
const fs = require('fs'), path = require('path');
const esbuild = require('esbuild');
const SRC = path.join(__dirname, '..', 'classic');
const livePath = path.join(SRC, 'index.html');
const srcPath = path.join(SRC, 'index.unbundled.html');
const live = fs.readFileSync(livePath, 'utf8');
if (!/game\.bundle\.js/.test(live)) fs.writeFileSync(srcPath, live); // fresh upload -> new source
const html = fs.readFileSync(srcPath, 'utf8');
const re = /<script([^>]*)src=["']([^"']+)["']([^>]*)>([\s\S]*?)<\/script>\s*/g;
const tags = []; let m;
while ((m = re.exec(html))) tags.push({ attrs: m[1] + m[3], src: m[2] });
const mods = [], classics = [];
for (const t of tags) {
  const clean = t.src.replace(/^\.\//, '').split('?')[0];
  if (!fs.existsSync(path.join(SRC, clean))) { console.log('skip (missing) ' + clean); continue; }
  (/type\s*=\s*["']module/.test(t.attrs) ? mods : classics).push(clean);
}
const stripQuery = { name: 'strip-query', setup(b) { b.onResolve({ filter: /.*/ }, a => {
  if (!a.path.startsWith('.') && !a.path.startsWith('/')) return null;
  const abs = path.resolve(a.resolveDir, a.path.split('?')[0]);
  return fs.existsSync(abs) ? { path: abs } : null; }); } };
const entry = path.join(SRC, '.entry.js');
fs.writeFileSync(entry, mods.map(s => 'import ' + JSON.stringify(path.join(SRC, s)) + ';').join('\n'));
esbuild.build({ entryPoints: [entry], bundle: true, format: 'esm', target: ['es2020'], minify: true, outfile: path.join(SRC, 'game.bundle.js'), plugins: [stripQuery], logLevel: 'error' }).then(() => {
fs.unlinkSync(entry);
fs.writeFileSync(path.join(SRC, 'classic.bundle.js'), classics.map(s => '/* ' + s + ' */\n' + fs.readFileSync(path.join(SRC, s), 'utf8')).join('\n;\n'));
const TAGS = '<script src="classic.bundle.js"></script>\n<script type="module" src="game.bundle.js"></script>\n';
let injected = false;
fs.writeFileSync(livePath, html.replace(re, () => { if (!injected) { injected = true; return TAGS; } return ''; }));
console.log('bundled ' + mods.length + ' modules + ' + classics.length + ' classic scripts -> ' + Math.round(fs.statSync(path.join(SRC, 'game.bundle.js')).size / 1048576 * 100) / 100 + ' MB');
}).catch(e => { console.error('bundle failed:', e.message.slice(0, 400)); process.exit(1); });
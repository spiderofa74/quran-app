const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'www');
const files = ['index.html', 'styles.css', 'manifest.webmanifest', 'sw.js', 'icon.svg', 'icon-192.png', 'icon-512.png'];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const file of files) {
  fs.copyFileSync(path.join(root, file), path.join(out, file));
}
esbuild.buildSync({
  entryPoints: [path.join(root, 'app-bootstrap.js')],
  bundle: true,
  platform: 'browser',
  target: ['es2020'],
  format: 'iife',
  outfile: path.join(out, 'app.js'),
  minify: false,
  sourcemap: false
});
console.log(`Prepared ${files.length + 1} web assets in www/ including bundled native audio support.`);

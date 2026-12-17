const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const file = path.resolve(__dirname, '../android/variables.gradle');
if (!fs.existsSync(file)) {
  console.error('Android variables.gradle was not generated.');
  process.exit(1);
}
let source = fs.readFileSync(file, 'utf8');
if (/minSdkVersion\s*=\s*\d+/.test(source)) {
  source = source.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 26');
} else {
  console.error('Could not locate minSdkVersion in variables.gradle; refusing to guess.');
  process.exit(1);
}
fs.writeFileSync(file, source);
console.log('Android minSdkVersion set to 26 (Android 8.0).');
execFileSync('python3', [path.resolve(__dirname, 'generate-icons.py')], { stdio: 'inherit' });

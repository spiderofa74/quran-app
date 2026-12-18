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

const manifestFile = path.resolve(__dirname, '../android/app/src/main/AndroidManifest.xml');
if (!fs.existsSync(manifestFile)) {
  console.error('AndroidManifest.xml was not generated.');
  process.exit(1);
}
let manifest = fs.readFileSync(manifestFile, 'utf8');
const permissions = [
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.WAKE_LOCK'
];
for (const permission of permissions) {
  if (!manifest.includes('android:name="' + permission + '"')) {
    manifest = manifest.replace('</manifest>', '    <uses-permission android:name="' + permission + '" />\n</manifest>');
  }
}
const service = `
        <service
            android:name="us.mediagrid.capacitorjs.plugins.nativeaudio.AudioPlayerService"
            android:description="@string/audio_player_service_description"
            android:foregroundServiceType="mediaPlayback"
            android:stopWithTask="false"
            android:exported="true">
            <intent-filter>
                <action android:name="androidx.media3.session.MediaSessionService" />
            </intent-filter>
        </service>`;
if (!manifest.includes('us.mediagrid.capacitorjs.plugins.nativeaudio.AudioPlayerService')) {
  manifest = manifest.replace('</application>', service + '\n    </application>');
}
fs.writeFileSync(manifestFile, manifest);
const stringsFile = path.resolve(__dirname, '../android/app/src/main/res/values/strings.xml');
fs.mkdirSync(path.dirname(stringsFile), { recursive: true });
let strings = fs.existsSync(stringsFile) ? fs.readFileSync(stringsFile, 'utf8') : '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n';
if (!strings.includes('audio_player_service_description')) {
  strings = strings.replace('</resources>', '    <string name="audio_player_service_description">Allows Quran recitation to continue in the background.</string>\n</resources>');
}
fs.writeFileSync(stringsFile, strings);
console.log('Configured Android media playback foreground service and required permissions.');

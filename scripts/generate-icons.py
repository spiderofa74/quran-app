from pathlib import Path
from PIL import Image
from collections import deque
import base64

ROOT = Path(__file__).resolve().parent.parent
source = ROOT / "assets" / "quran-icon-source.jpg.b64"
encoded = "".join(source.read_text().split())
raw = base64.b64decode(encoded + "=" * (-len(encoded) % 4))
tmp = ROOT / "assets" / "quran-icon-source.jpg"
tmp.write_bytes(raw)
im = Image.open(tmp).convert("RGBA").resize((512, 512), Image.Resampling.LANCZOS)
pixels = im.load()
w, h = im.size
seen = bytearray(w * h)
queue = deque()

def near_white(x, y):
    r, g, b, a = pixels[x, y]
    return r >= 238 and g >= 238 and b >= 232 and max(r, g, b) - min(r, g, b) <= 20

for x in range(w):
    if near_white(x, 0): queue.append((x, 0))
    if near_white(x, h - 1): queue.append((x, h - 1))
for y in range(h):
    if near_white(0, y): queue.append((0, y))
    if near_white(w - 1, y): queue.append((w - 1, y))

while queue:
    x, y = queue.popleft()
    idx = y * w + x
    if seen[idx] or not near_white(x, y):
        continue
    seen[idx] = 1
    pixels[x, y] = (0, 0, 0, 0)
    if x: queue.append((x - 1, y))
    if x + 1 < w: queue.append((x + 1, y))
    if y: queue.append((x, y - 1))
    if y + 1 < h: queue.append((x, y + 1))

# The edge-connected white background becomes transparent; the white Quran pages remain intact.
im.save(ROOT / "icon-512.png", optimize=True)
im.resize((192, 192), Image.Resampling.LANCZOS).save(ROOT / "icon-192.png", optimize=True)

android = ROOT / "android" / "app" / "src" / "main" / "res"
if android.exists():
 sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
 for density, size in sizes.items():
     folder = android / ("mipmap-" + density)
     folder.mkdir(parents=True, exist_ok=True)
     icon = im.resize((size, size), Image.Resampling.LANCZOS)
     icon.save(folder / "ic_launcher.png", optimize=True)
     icon.save(folder / "ic_launcher_round.png", optimize=True)
     foreground = im.resize((size, size), Image.Resampling.LANCZOS)
     foreground.save(folder / "ic_launcher_foreground.png", optimize=True)

 adaptive = android / "mipmap-anydpi-v26"
 adaptive.mkdir(parents=True, exist_ok=True)
 (adaptive / "ic_launcher.xml").write_text('''<?xml version="1.0" encoding="utf-8"?>
 <adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
     <background android:drawable="@color/quran_icon_background"/>
     <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
 </adaptive-icon>
 ''')
 (adaptive / "ic_launcher_round.xml").write_text('''<?xml version="1.0" encoding="utf-8"?>
 <adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
     <background android:drawable="@color/quran_icon_background"/>
     <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
 </adaptive-icon>
 ''')
 values = android / "values"
 values.mkdir(parents=True, exist_ok=True)
 (values / "quran_icon_colors.xml").write_text('''<?xml version="1.0" encoding="utf-8"?>
 <resources><color name="quran_icon_background">#063F32</color></resources>
 ''')
else:
 print("Android resources are not created yet; PWA icons generated.")
print("Generated transparent Quran app icons for PWA and Android launcher.")

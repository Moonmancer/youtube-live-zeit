# Baut das unsignierte Add-on-Paket aus src/ (npm run build).
#
# Ergebnis: dist/<version>/youtube-live-zeit-<version>-unsigned.xpi
# Diese Datei wird nur gebraucht, wenn von Hand bei addons.mozilla.org
# hochgeladen wird; release.py --sign reicht src/ direkt ein.
import hashlib
import json
import os
import zipfile

os.chdir(os.path.dirname(os.path.abspath(__file__)))
SRC = "src"

with open(os.path.join(SRC, "manifest.json"), encoding="utf-8") as fh:
    manifest = json.load(fh)

files = sorted(
    os.path.relpath(os.path.join(folder, name), SRC).replace(os.sep, "/")
    for folder, _, names in os.walk(SRC) for name in names if not name.startswith(".")
)

# Alles, worauf das Manifest verweist, muss auch im Paket sein.
action = manifest.get("browser_action", {})
referenced = set(manifest.get("icons", {}).values())
referenced.update(action[k] for k in ("default_icon", "default_popup") if k in action)
for cs in manifest.get("content_scripts", []):
    referenced.update(cs.get("js", []) + cs.get("css", []))
missing = sorted(referenced - set(files))
if missing:
    raise SystemExit("im Manifest referenziert, aber nicht in src/: " + ", ".join(missing))

version = manifest["version"]
xpi = os.path.join("dist", version, "youtube-live-zeit-%s-unsigned.xpi" % version)
os.makedirs(os.path.dirname(xpi), exist_ok=True)
with zipfile.ZipFile(xpi, "w", zipfile.ZIP_DEFLATED) as z:
    for f in files:
        z.write(os.path.join(SRC, f), f)  # manifest.json liegt damit auf oberster Ebene

with open(xpi, "rb") as fh:
    data = fh.read()
print("%s  Version %s" % (manifest["name"], version))
for f in files:
    print("  %-22s %7d Bytes" % (f, os.path.getsize(os.path.join(SRC, f))))
print("%s: %d Bytes" % (xpi, len(data)))
print("sha256: %s" % hashlib.sha256(data).hexdigest())

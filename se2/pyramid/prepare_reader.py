"""Materialize ignored reader assets for the existing offline JavaScript audits."""
import json
from pathlib import Path
import subprocess
import proof_atlas as atlas

root = Path(__file__).resolve().parent
manifest = atlas.template()
if manifest["version"] != "abb2bf59e33d":
    raise SystemExit("Install the reader pinned in requirements.txt")
tracked = set(subprocess.check_output(
    ["git", "ls-files", "--", "public"], cwd=root, text=True
).splitlines())
for name in atlas.FILES:
    if "public/" + name in tracked:
        raise SystemExit(f"Reader asset tracked by the edition: {name}")
for name in sorted(atlas.FILES):
    target = root / "public" / name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(atlas.read(name))
(root / "template.json").write_text(json.dumps({**manifest, "files": sorted(atlas.FILES)}) + "\n")
print("Installed reader", manifest["version"])

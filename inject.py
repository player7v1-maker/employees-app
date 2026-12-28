import os, pathlib, sys
need = {"__HOST__": "APP_HOST", "__ID__": "APP_ID", "__OWNER__": "APP_OWNER"}
root, seen = pathlib.Path(__file__).resolve().parent, set()
values = {k: os.environ.get(v, "").strip() for k, v in need.items()}
missing = [need[k] for k, v in values.items() if not v]
if missing: sys.exit("missing secret: " + " ".join(missing))
for part in ("src", "modules", "plugins", "app.json"):
    for f in ([root / part] if (root / part).is_file() else (root / part).rglob("*")):
        if f.suffix not in (".ts", ".tsx", ".js", ".json", ".swift", ".plist", ".podspec"): continue
        t = new = f.read_text("utf8")
        for k, v in values.items():
            if k in new: seen.add(k); new = new.replace(k, v)
        if new != t: f.write_text(new, "utf8")
if seen != set(need): sys.exit("a placeholder was not found")
print("ready")

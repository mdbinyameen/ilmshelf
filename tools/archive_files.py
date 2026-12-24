import hashlib
import json
import pathlib
import subprocess
import urllib.parse


def valid(p, meta):
    if not p.exists() or p.stat().st_size != int(meta["size"]):
        return False
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha1").hexdigest() == meta["sha1"]


def metadata(item, folder):
    folder.mkdir(parents=True, exist_ok=True)
    manifest = folder / "metadata.json"
    if not manifest.exists():
        subprocess.run(
            ["curl", "-fsSL", "https://archive.org/metadata/" + item, "-o", manifest],
            check=True,
        )
    return json.loads(manifest.read_text())


def fetch(name, *, root, files, item, data):
    assert pathlib.Path(name).name == name
    p = root / name
    if valid(p, files[name]):
        return True
    tmp = p.with_suffix(p.suffix + ".part")
    for url in ["https://archive.org/download/" + item] + [
        "https://" + data[k] + data["dir"] for k in ("d1", "d2")
    ]:
        if tmp.exists() and tmp.stat().st_size >= int(files[name]["size"]):
            tmp.unlink()
        r = subprocess.run(
            [
                "curl",
                "-fsSL",
                "--connect-timeout",
                "20",
                "--speed-time",
                "45",
                "--speed-limit",
                "500",
                "--max-time",
                "360",
                "-C",
                "-",
                url + "/" + urllib.parse.quote(name),
                "-o",
                tmp,
            ]
        )
        if valid(tmp, files[name]):
            tmp.replace(p)
            print("Verified", name, flush=True)
            return True
        if r.returncode == 33:
            tmp.unlink(missing_ok=True)
    print("Failed", name, flush=True)
    return False

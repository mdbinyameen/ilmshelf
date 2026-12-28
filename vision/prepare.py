"""Makes the Xcode project of the Apple Vision Pro app: python3 vision/prepare.py

Capacitor has no visionOS build, so its iOS source is copied from node_modules and two calls
that Vision Pro does not have are left out. Run `npm run build && npx cap sync ios` first.
"""
import re, shutil, subprocess
from pathlib import Path

here = Path(__file__).parent
out = here / "build" / "capacitor"
source = here.parent / "node_modules/@capacitor/ios"
if not (here.parent / "ios/App/App/public/index.html").exists():
    raise SystemExit("Run `npm run build && npx cap sync ios` first.")
shutil.rmtree(out, ignore_errors=True)
for part in ("Capacitor/Capacitor", "CapacitorCordova/CapacitorCordova"):
    shutil.copytree(source / part, out / part)

path = out / "Capacitor/Capacitor/CAPBridgeViewController.swift"
text = path.read_text()
for part in (
    r"    override open func canPerformUnwindSegueAction\(.*?\n    }\n",
    r" *self\.setNeedsStatusBarAppearanceUpdate\(\)\n",
):
    text, found = re.subn(part, lambda hit: f"#if !os(visionOS)\n{hit[0]}#endif\n", text, flags=re.S)
    if not found:
        raise SystemExit(f"Capacitor changed. Check this part by hand: {part}")
path.write_text(text)

subprocess.run(["xcodegen", "--spec", str(here / "project.yml")], check=True)

# xcodegen keeps headers private. Capacitor's module needs them public.
project = here / "IlmShelfVision.xcodeproj/project.pbxproj"
project.write_text(re.sub(r"(/\* \S+\.h in Headers \*/ = \{isa = PBXBuildFile; fileRef = \w+ /\* \S+ \*/;)(?: settings = \{[^}]*\};)? \};",
                          r"\1 settings = {ATTRIBUTES = (Public, ); }; };", project.read_text()))

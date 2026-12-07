"""Copy what the demo page needs into docs/ (GitHub Pages serves only that folder):
the JavaScript module and the example inputs, and stamp the links to the page's own files with a
short hash of their content (`assets/demo.css?v=3fa9c1d2e4`), so a browser that holds an older copy
asks for the new one as soon as the file changes. Run from the repository root:

    python tools/sync_docs.py

The CI run repeats it and fails if docs/ changes, so a copy cannot drift from its original.
"""

import hashlib
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXAMPLES = ("romanempire", "potterlimes")


STAMPED = {
    # the file that carries the links -> the files it links to
    "index.html": ("palette.css", "site.css", "demo.css", "site.js", "demo.js"),
    "demo.js": ("alligator-ca.mjs", "plot.mjs"),
}


def short_hash(path: Path) -> str:
    """Of the content with LF line ends, so that a Windows checkout and a Linux one give the same stamp."""
    return hashlib.sha256(path.read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:10]


def stamp(path: Path, names: tuple[str, ...], assets: Path) -> bool:
    """Write `?v=<hash>` after every link to one of `names`; returns whether the file changed."""
    before = path.read_bytes()
    after = before
    for name in names:
        pattern = rb'(["\'](?:\./|assets/)' + re.escape(name.encode()) + rb")(?:\?v=[0-9a-f]+)?([\"'])"
        after = re.sub(pattern, rb"\1?v=" + short_hash(assets / name).encode() + rb"\2", after)
    if after != before:
        path.write_bytes(after)
    return after != before


def main() -> None:
    docs = ROOT / "docs"
    (docs / "assets").mkdir(parents=True, exist_ok=True)
    (docs / "examples").mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / "js" / "src" / "alligator-ca.mjs", docs / "assets" / "alligator-ca.mjs")
    print("wrote docs/assets/alligator-ca.mjs")
    for name in EXAMPLES:
        for kind in ("counts", "dates"):
            shutil.copyfile(ROOT / "golden" / name / f"{kind}.csv", docs / "examples" / f"{name}-{kind}.csv")
            print(f"wrote docs/examples/{name}-{kind}.csv")
    assets = docs / "assets"
    # the module first: the stamps in demo.js depend on it, and those in index.html on demo.js
    for holder, names in (("demo.js", STAMPED["demo.js"]), ("index.html", STAMPED["index.html"])):
        path = assets / holder if holder.endswith(".js") else docs / holder
        stamp(path, names, assets)
        print(f"stamped {path.relative_to(ROOT).as_posix()}")


if __name__ == "__main__":
    main()

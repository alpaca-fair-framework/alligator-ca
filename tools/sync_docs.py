"""Copy what the demo page needs into docs/ (GitHub Pages serves only that folder):
the JavaScript module and the example inputs. Run from the repository root:

    python tools/sync_docs.py

The CI run repeats it and fails if docs/ changes, so a copy cannot drift from its original.
"""

import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXAMPLES = ("romanempire", "potterlimes")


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


if __name__ == "__main__":
    main()

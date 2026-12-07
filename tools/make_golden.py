"""Write golden/<case>/expected.agt from the Python version (the reference). Run from the repository root:

    python tools/make_golden.py
"""

import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main() -> None:
    sys.path.insert(0, str(ROOT / "python" / "src"))
    from alligator_ca import Options, counts_to_agt

    cases = json.loads((ROOT / "golden" / "cases.json").read_text(encoding="utf-8"))["cases"]
    for case in cases:
        folder = ROOT / "golden" / case["folder"]
        result = counts_to_agt(
            (folder / "counts.csv").read_text(encoding="utf-8"),
            (folder / "dates.csv").read_text(encoding="utf-8"),
            Options(**case["options"]),
            name=case["name"],
        )
        (folder / f"expected-{case['name']}.agt").write_text(result["agt"], encoding="utf-8", newline="\n")
        print("wrote", folder.relative_to(ROOT) / f"expected-{case['name']}.agt")
    write_table(cases)
    copy_for_r_package(cases)


def copy_for_r_package(cases: list) -> None:
    """r-package/inst/extdata/golden: a copy of the golden files, because an R package cannot see ../golden."""
    target = ROOT / "r-package" / "inst" / "extdata" / "golden"
    shutil.rmtree(target, ignore_errors=True)
    target.mkdir(parents=True)
    shutil.copyfile(ROOT / "golden" / "cases.tsv", target / "cases.tsv")
    for case in cases:
        out = target / case["folder"]
        out.mkdir(exist_ok=True)
        for name in ("counts.csv", "dates.csv", f"expected-{case['name']}.agt"):
            shutil.copyfile(ROOT / "golden" / case["folder"] / name, out / name)
    print("wrote", target.relative_to(ROOT))


def write_table(cases: list) -> None:
    """golden/cases.tsv: the same cases for R, which reads no JSON without a package."""
    head = "folder\tname\tmin_types\tmin_units\tcoords\tweights\tprecision\tswap\tsign\tskip_sign_check"
    rows = [head]
    for case in cases:
        o = case["options"]
        values = [case["folder"], case["name"], o.get("min_types", 1), o.get("min_units", 1), o.get("coords", "both"),
                  o.get("weights", "eigen"), o.get("precision", 4), str(o.get("swap", False)).upper(),
                  o.get("sign", "maxabs"), str(bool(case.get("skip_sign_check"))).upper()]
        rows.append("\t".join(str(v) for v in values))
    (ROOT / "golden" / "cases.tsv").write_text("\n".join(rows) + "\n", encoding="utf-8", newline="\n")
    print("wrote golden/cases.tsv")


if __name__ == "__main__":
    main()

"""The Python version against the golden files, and against numpy where numpy is installed."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from alligator_ca import CaError, Options, analyse, counts_to_agt, read_table
from alligator_ca.cli import main

GOLDEN = Path(__file__).resolve().parents[2] / "golden"
SPEC = json.loads((GOLDEN / "cases.json").read_text(encoding="utf-8"))
CASES = SPEC["cases"]


def block(agt: str):
    lines = agt.split("\n")
    end = lines.index("#provenance") if "#provenance" in lines else len(lines)
    weights = [float(x) for x in lines[2][1:].split("|")]
    rows = [line.split("\t") for line in lines[lines.index("#data") + 2 : end] if line]
    return weights, rows


@pytest.mark.parametrize("case", CASES, ids=lambda c: c["name"])
def test_the_golden_files(case):
    folder = GOLDEN / case["folder"]
    out = counts_to_agt(
        (folder / "counts.csv").read_text(encoding="utf-8"), (folder / "dates.csv").read_text(encoding="utf-8"),
        Options(**case["options"]), name=case["name"],
    )
    want_w, want = block((folder / f"expected-{case['name']}.agt").read_text(encoding="utf-8"))
    got_w, got = block(out["agt"])
    assert len(got) == len(want)
    assert all(abs(a - b) <= SPEC["tolerance"]["eigenvalues"] for a, b in zip(got_w, want_w, strict=True))
    for g, w in zip(got, want, strict=True):
        assert g[0] == w[0] and g[4:] == w[4:]
        for a, b in zip(g[1:4], w[1:4], strict=True):
            assert abs(float(a) - float(b)) <= SPEC["tolerance"]["coordinates"]


def test_the_output_is_deterministic():
    folder = GOLDEN / "romanempire"
    args = ((folder / "counts.csv").read_text(), (folder / "dates.csv").read_text())
    assert counts_to_agt(*args)["agt"] == counts_to_agt(*args)["agt"]


def test_the_analysis_agrees_with_numpy():
    np = pytest.importorskip("numpy")
    table = read_table((GOLDEN / "potterlimes" / "counts.csv").read_text(), Options(min_types=2, min_units=2))
    analysis, _ = analyse(table, 3, "maxabs")
    n = np.zeros((len(table.rows), len(table.cols)))
    for (kind, unit), count in table.cells.items():
        n[table.rows.index(kind), table.cols.index(unit)] = count
    p = n / n.sum()
    r, c = p.sum(1), p.sum(0)
    s = (p - np.outer(r, c)) / np.sqrt(np.outer(r, c))
    u, d, _vt = np.linalg.svd(s, full_matrices=False)
    assert np.allclose(analysis.eigenvalues, d[:3] ** 2, atol=1e-10)
    reference = u[:, :3] * d[:3] / np.sqrt(r)[:, None]
    mine = np.array([analysis.rows[name] for name in table.rows])
    assert np.allclose(np.abs(mine), np.abs(reference), atol=1e-8)


def test_too_small_a_table_is_refused():
    with pytest.raises(CaError):
        analyse(read_table("a\tx\t1\n", Options()), 3)


def test_the_command_line_writes_the_file(tmp_path):
    out = tmp_path / "r.agt"
    code = main([str(GOLDEN / "romanempire" / "counts.csv"), str(GOLDEN / "romanempire" / "dates.csv"), "-o", str(out), "--name", "romanempire"])
    assert code == 0 and out.read_text(encoding="utf-8").startswith("#9999\n#true\n")

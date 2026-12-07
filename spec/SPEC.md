# Specification of step 1 (alligator-ca)

One description for three implementations: Python (`python/`), R (`r-package/`) and JavaScript (`js/`).
Where this text and a language disagree, the Python version is the reference and the golden files
(`golden/`) decide.

## Input

1. **Counts.** Either a *list* with three columns (type, unit, count), or a *matrix* (first column the
   types, header line the units). Counts of zero or less are not entries. A header line of a list is
   detected when the third field of the first line is not a number.
2. **Dates.** A CSV with a header containing `name`, `from`, `to` and optionally `fixed` (further columns,
   such as `method_f`, are ignored). The separator (`,`, `;` or tab) is found in the first line. A line
   is `fixed` when `fixed` says so or, if that column is empty, when `from` and `to` are both present
   and not the floating value; otherwise `floating`.

Names are matched exactly. Types are the rows of the analysis, units are its columns (`swap` exchanges
them). Dated names that are neither a type nor a unit are left out with a warning (`strict`: an error).

## Mathematics

Benzecri; the same as `FactoMineR::CA()` and `ca::ca()` (checked in `r-package/tests/crosscheck.R`).

    P = N / sum(N)                      masses r = row sums of P, c = column sums of P
    S = (P - r c') / sqrt(r c')         standardised residuals
    S = U d V'                          singular value decomposition
    eigenvalue_k = d_k^2                inertia = sum of the eigenvalues
    rows:    F = U d / sqrt(r)          principal coordinates
    columns: G = V d / sqrt(c)

Python and JavaScript compute the decomposition through the eigenvalues of the smaller of `S'S` and
`SS'` with Jacobi rotations (80 sweeps at most; stop when the off-diagonal sum of squares is below
1e-30 of the total), R uses `svd()`. The results agree to about 1e-10.

Axes whose eigenvalue is not above 1e-12 of the first one are dropped and written as 0, with a warning
(`dims` axes are always written; the AGT file has three).

## Sign

Singular vectors have no sign. `sign = "maxabs"` (default): on every axis, the coordinate of largest
absolute value, searched over the types first and then the units, the lowest index winning a tie, is made
positive; the whole axis is turned if needed. `sign = "none"`: whatever the solver returns (not
comparable between languages). Names are sorted by code point (C locale), in R by `sort(method = "radix")`.

## Options

| Option | Default | Meaning |
|---|---|---|
| `layout` | `list` | `list` or `matrix` |
| `separator` | tab | field separator of the counts |
| `quote` | `"` | text delimiter of the counts |
| `header` | detected | first line is a header (`true`/`false`) |
| `swap` | false | swap type and unit |
| `min_types` | 1 | a type must occur in at least this many units |
| `min_units` | 1 | a unit must hold at least this many types |
| `duplicates` | `last` | a repeated type/unit pair: the last count wins (as the R script of the ADP service) or `sum` |
| `dims` | 3 | axes to compute |
| `coords` | `both` | points written: `row` (types), `col` (units) or `both` |
| `sign` | `maxabs` | see above |
| `weights` | `eigen` | line 3 of the AGT file: the three eigenvalues, or `1.0|1.0|1.0` |
| `floating_value` | `9999` | the value that marks a floating date |
| `precision` | 4 | decimals of the coordinates (`-0.0000` is written `0.0000`) |
| `embed` | true | append the provenance record |

The minima are applied repeatedly, because removing a unit can push a type below its minimum
(ADP service: `min_types = 2`, `min_units = 2`). Everything dropped is listed in the provenance record.

Python: `Options(min_types=2)`; R: `ca_options(min_types = 2)`; JavaScript: `{ min_types: 2 }`.

## Output: the AGT file

    #9999                       floating value
    #true                       (kept as the Alligator expects it)
    #w1|w2|w3                   weights of the axes
    #data
    name  x  y  z  von  bis  fixed
    ...                         one line per point, tab separated, in the order of the dates table
    #provenance                 optional; JSON, sorted keys, indent 2

The provenance record has no clock: SHA-256 of both inputs, counts, settings, eigenvalues, inertia, the axes
that were turned, and what was discarded. It names the language in `software.language` and is therefore
the one part that differs between implementations; the golden tests compare the data block only.

## Known differences

* R does not read a quoted field that contains a line break (Python and JavaScript do).
* `sign = "none"` returns solver-dependent signs; the golden tests compare absolute values then.

## Golden files

`golden/cases.json` (and `cases.tsv` for R) lists the cases; each has `counts.csv`, `dates.csv` and
`expected-<name>.agt`, written by `python tools/make_golden.py` from the Python version. Tolerance:
0.00015 on coordinates (rounding of the last decimal), 0.0000015 on eigenvalues. The R version is
additionally checked against `ca` and `FactoMineR`.

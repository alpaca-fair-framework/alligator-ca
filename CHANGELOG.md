# Changelog

Format after [Keep a Changelog](https://keepachangelog.com/); versions follow [Semantic Versioning](https://semver.org/).
The two versions before 0.1.0 are set retrospectively (tags `v0.0.1`, `v0.0.2`) from the Git history of the
repository, formerly `RGZM/alligator-ca`, now `alpaca-fair-framework/alligator-ca`.

## [Unreleased]

### Added

* Demo: the names in the plot are placed so that they do not cover each other or a marker and stay inside the plot (`placeLabels`); the links of the page to its own files carry a hash of the file (`?v=…`, written by `tools/sync_docs.py`), so a browser does not mix an old stylesheet with a new page.
* R package ready for CRAN: testthat tests (golden files, cross-check against `ca` and `FactoMineR`), a vignette, `NEWS.md`, `README.md`, `.Rbuildignore`. The golden files are copied into `r-package/inst/extdata/golden` by `tools/make_golden.py` (an R package cannot see `../golden`); `tests/golden.R` and `tests/crosscheck.R` are replaced by `tests/testthat/`.
* Browser demo in `docs/` (GitHub Pages): counts and dates in, all options of the specification, summary, 2D plot, AGT file for download; English and German.
* The page uses the design of alligator-engine (header, menu, palette, fonts, light and dark mode, language switch) and starts in English.
* `tools/sync_docs.py` copies the JavaScript module and the examples into `docs/`; the CI run checks that nothing drifts. Node tests for the page's plot and copies.

## [0.1.0] – 2026-12-07

Step 1 of the Alligator in three languages, with shared golden files.

### Added

* Python package `alligator_ca` (from `alligator-engine`, without dependencies), command `alligator-ca`.
* R package `alligatorca` in base R, RStudio script, cross-check against `ca` and `FactoMineR`.
* JavaScript ES module without dependencies, command line for Node.
* Golden files (romanempire, potterlimes, two small cases) and tests in all three languages; CI workflow.
* Specification in `spec/SPEC.md`; `PRIMER.md`, `CITATION.cff`, `.gitattributes`.
* Sophie C. Schmidt as author in `CITATION.cff` and the R package.

### Changed

* `README.md` describes the three versions. The R scripts of the ADP service and the example data are unchanged.

## [0.0.2] – 2022-07-29

Format description and a first complete example (Florian Thiery, Sophie C. Schmidt).

### Added

* `data/_format/agt.md`, the description of the AGT format.
* `data/romanempire/` with counts, dates and the resulting AGT file; `data/potters_ca.png`.

### Changed

* The layout of the AGT output follows the AGT standard (Sophie C. Schmidt); tab separation of the data lines was still missing.
* `data/dates.csv` updated (2022-04-05).

## [0.0.1] – 2021-05-27

The R scripts (Sophie C. Schmidt, Florian Thiery).

### Added

* `R/ca_script.R`: the script of the ADP service by Allard Mees (`ca::ca()`, plots) with the FactoMineR/factoextra code of ChronoCongo; the commit message speaks of "Dirks and Allards code".
* `R/2021-05-27_ca_script.R`: the two scripts merged; the first version that writes an AGT file (`export/SinkCAValues.agt`).
* `data/ca_potterlimes.csv`, `data/dates.csv`: test data (2021-05-11).

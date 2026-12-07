# alligatorca 0.1.0

* First release of the R version of alligator-ca (step 1 of the Alligator), base R only.
* `ca_counts_to_agt()` turns the text of a table of counts and of a list of dates into an AGT file; the three steps
  are also available as `ca_read_table()`, `ca_analyse()` and `ca_build_agt()`.
* The coordinates equal those of `FactoMineR::CA()` and `ca::ca()` up to the sign of each axis (tested), and the
  results agree with the Python and JavaScript versions within 1e-4 on shared golden files.
* The sign of every axis is fixed (`sign = "maxabs"`), names are sorted in the C locale, and the optional provenance
  record carries the SHA-256 of the inputs but no clock, so a run can be reproduced byte for byte.
* A vignette and tests (testthat, with the golden files in `inst/extdata/golden`) are part of the package.

# alligator-ca

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24950475.svg)](https://doi.org/10.5281/zenodo.24950475)

Step 1 of the [Alligator](https://github.com/alpaca-fair-framework/alligator-engine): **correspondence
analysis**. A table of counts (types by units) and a list of dates become an **AGT file**, the input of
the transformation to interval algebra (step 2, in alligator-engine) and of the AMT output (step 3,
in AMT.engine).

    counts.csv + dates.csv  ──►  correspondence analysis  ──►  data.agt  ──►  alligator-engine  ──►  AMT
                                       (this repository)                       (step 2)             (step 3)

The same method exists here three times, so that it runs where the data are:

| | Folder | For | Dependencies |
|---|---|---|---|
| **R** | [`r-package/`](r-package) | RStudio, the ADP service, later CRAN | none (base R, `svd()`) |
| **Python** | [`python/`](python) | scripts, notebooks, alligator-engine | none (standard library) |
| **JavaScript** | [`js/`](js) | browser and Node | none (one ES module) |

All three do the same maths with the same options ([`spec/SPEC.md`](spec/SPEC.md)) and are tested against the
same [golden files](golden): the romanempire and potterlimes data of alligator-engine, one expected AGT file per
case, coordinates equal within 1e-4, the sign of every axis fixed (largest absolute value positive). The R version
agrees with `ca` and `FactoMineR::CA()` to 1e-8.

## In the browser

**[https://alpaca-fair-framework.github.io/alligator-ca/](https://alpaca-fair-framework.github.io/alligator-ca/)**: the JavaScript version as a web page. Drop or paste the counts and the dates, set the
options of the specification, read the result (summary, 2D plot of the first two axes, the AGT file) and download it. English and German;
nothing is sent anywhere. The page lives in [`docs/`](docs); `python tools/sync_docs.py` copies the module and the examples there.
Locally it has to be served (`python -m http.server -d docs`), because browsers do not load modules from files.

## R (RStudio)

Open [`r-package/inst/rstudio/alligator_ca_rstudio.R`](r-package/inst/rstudio/alligator_ca_rstudio.R), set the file
names and options at the top, press *Source*. Nothing has to be installed. As a package:

    install.packages("r-package", repos = NULL, type = "source")
    library(alligatorca)
    result <- ca_counts_to_agt(counts_text, dates_text, ca_options(min_types = 2, min_units = 2), name = "mydata")

## Python

    pip install ./python
    alligator-ca golden/romanempire/counts.csv golden/romanempire/dates.csv -o romanempire.agt

## JavaScript

    node js/bin/alligator-ca.mjs golden/romanempire/counts.csv golden/romanempire/dates.csv --name romanempire

    import { countsToAgt } from "./js/src/alligator-ca.mjs";   // browser or Node
    const { agt } = countsToAgt(countsText, datesText, { min_types: 2, min_units: 2 });

## Input

*Counts*: a list (type, unit, count; tab separated) or a matrix. *Dates*: `name,from,to,fixed`, one line per
type or unit that has a date. Without dates you get a form to fill in. See [`golden/romanempire`](golden/romanempire).

## Tests

    python tools/make_golden.py                      # only when the reference changes
    cd python && pip install -e .[test] && pytest
    R CMD build r-package && R CMD check --no-manual alligatorca_*.tar.gz     # testthat (golden files, cross-check) and vignette
    cd js && node --test

## History

The R scripts of the ADP service by Allard Mees (`R/`, using `ca::ca()`; ChronoCongo scripts with FactoMineR) and the
example data (`data/`) stay as they were; they are the origin of this work. The Python version was developed in
[alligator-engine](https://github.com/alpaca-fair-framework/alligator-engine) and moves here; alligator-engine takes
it from this repository.

## Licence and citation

MIT, see [LICENSE](LICENSE). Citation: [CITATION.cff](CITATION.cff). Every version is archived on Zenodo; the DOI [10.5281/zenodo.24950475](https://doi.org/10.5281/zenodo.24950475) always resolves to the latest version, version 0.1.0 is [10.5281/zenodo.24950476](https://doi.org/10.5281/zenodo.24950476).

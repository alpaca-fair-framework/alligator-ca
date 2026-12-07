# alligatorca

Step 1 of the Alligator in R: a table of counts (types by units) and a list of dates become an AGT file, the input of
the seriation to interval algebra ([alligator-engine](https://alpaca-fair-framework.github.io/alligator-engine/)).
Correspondence analysis after Benzecri in base R only; the same method and options exist for Python and JavaScript in
[alligator-ca](https://github.com/alpaca-fair-framework/alligator-ca), where the specification (`spec/SPEC.md`) and
the golden files are.

```r
install.packages("r-package", repos = NULL, type = "source")   # from a clone of alligator-ca
library(alligatorca)
counts <- "a\tx\t3\na\ty\t1\nb\tx\t2\nb\ty\t5\nc\tx\t1\nc\ty\t1\nc\tz\t4\nd\tz\t2\nd\ty\t1\n"
dates  <- "name,from,to,fixed\nx,10,50,fixed\ny,40,90,fixed\nz,9999,9999,floating\n"
cat(ca_counts_to_agt(counts, dates, ca_options(embed = FALSE))$agt)
```

See `vignette("alligatorca")`. Licence: MIT. Authors: Florian Thiery, Sophie C. Schmidt, Allard W. Mees (LEIZA).

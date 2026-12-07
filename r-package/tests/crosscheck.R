# Cross-check against the two reference implementations, up to the sign of each axis.
# Needs the packages 'ca' and 'FactoMineR' (Suggests); skipped quietly where they are not installed.
# Run from the repository root:  Rscript r-package/tests/crosscheck.R
if (!requireNamespace("ca", quietly = TRUE) || !requireNamespace("FactoMineR", quietly = TRUE)) {
  cat("ca / FactoMineR not installed: skipped\n"); quit(status = 0)
}
if (!("alligatorca" %in% loadedNamespaces()) && !requireNamespace("alligatorca", quietly = TRUE)) {
  here <- dirname(sub("--file=", "", grep("--file=", commandArgs(FALSE), value = TRUE)[1]))
  for (f in list.files(file.path(here, "..", "R"), full.names = TRUE)) source(f)
} else library(alligatorca)
d <- normalizePath(getwd()); while (!file.exists(file.path(d, "golden", "cases.tsv")) && dirname(d) != d) d <- dirname(d)
if (!file.exists(file.path(d, "golden", "cases.tsv"))) { cat("golden folder not found: skipped\n"); quit(status = 0) }
text <- paste(readLines(file.path(d, "golden", "potterlimes", "counts.csv"), warn = FALSE), collapse = "\n")
table <- ca_read_table(text, ca_options(min_types = 2, min_units = 2))
mine <- ca_analyse(table, 3, "maxabs")$analysis
n <- matrix(0, length(table$rows), length(table$cols), dimnames = list(table$rows, table$cols))
n[cbind(match(table$cells$kind, table$rows), match(table$cells$unit, table$cols))] <- table$cells$count
same_up_to_sign <- function(a, b) all(sapply(seq_len(ncol(a)), function(k) min(max(abs(a[, k] - b[, k])), max(abs(a[, k] + b[, k]))) < 1e-8))
ref <- ca::ca(n, nd = 3)
fm <- FactoMineR::CA(n, ncp = 3, graph = FALSE)
checks <- c(
  "ca: eigenvalues" = max(abs(mine$eigenvalues - ref$sv[1:3]^2)) < 1e-10,
  "ca: row coordinates" = same_up_to_sign(mine$rows, ref$rowcoord[, 1:3] %*% diag(ref$sv[1:3])),
  "ca: column coordinates" = same_up_to_sign(mine$cols, ref$colcoord[, 1:3] %*% diag(ref$sv[1:3])),
  "FactoMineR: eigenvalues" = max(abs(mine$eigenvalues - fm$eig[1:3, 1])) < 1e-10,
  "FactoMineR: row coordinates" = same_up_to_sign(mine$rows, fm$row$coord[, 1:3]),
  "FactoMineR: column coordinates" = same_up_to_sign(mine$cols, fm$col$coord[, 1:3])
)
for (k in names(checks)) cat(if (checks[[k]]) "ok  " else "FAIL", k, "\n")
if (!all(checks)) quit(status = 1)

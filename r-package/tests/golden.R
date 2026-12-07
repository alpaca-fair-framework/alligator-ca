# Golden-file tests: every case of golden/cases.tsv must come out as the Python reference has it.
# Run from the repository root:  Rscript r-package/tests/golden.R
# (skipped quietly when the golden folder is not around, as in an installed package).
find_root <- function() {
  d <- normalizePath(getwd())
  for (i in 1:5) { if (file.exists(file.path(d, "golden", "cases.tsv"))) return(d); d <- dirname(d) }
  NULL
}
if (!("alligatorca" %in% loadedNamespaces()) && !requireNamespace("alligatorca", quietly = TRUE)) {
  here <- dirname(sub("--file=", "", grep("--file=", commandArgs(FALSE), value = TRUE)[1]))
  for (f in list.files(file.path(here, "..", "R"), full.names = TRUE)) source(f)
} else library(alligatorca)
root <- find_root()
if (is.null(root)) { cat("golden folder not found: skipped\n"); quit(status = 0) }
read <- function(...) paste(readLines(file.path(root, ...), warn = FALSE, encoding = "UTF-8"), collapse = "\n")
tol_coord <- 0.00015; tol_eig <- 0.0000015
block <- function(agt) {
  lines <- strsplit(agt, "\n", fixed = TRUE)[[1]]
  stop_at <- match("#provenance", lines, nomatch = length(lines) + 1L) - 1L
  list(weights = as.numeric(strsplit(substring(lines[3], 2), "|", fixed = TRUE)[[1]]),
       rows = strsplit(lines[(match("#data", lines) + 2L):stop_at], "\t", fixed = TRUE))
}
cases <- read.delim(file.path(root, "golden", "cases.tsv"), stringsAsFactors = FALSE, colClasses = "character")
failures <- 0L
check <- function(ok, what) if (!isTRUE(ok)) { failures <<- failures + 1L; cat("FAIL:", what, "\n") }
for (i in seq_len(nrow(cases))) {
  k <- cases[i, ]
  options <- ca_options(min_types = as.numeric(k$min_types), min_units = as.numeric(k$min_units), coords = k$coords,
                        weights = k$weights, precision = as.numeric(k$precision), swap = k$swap == "TRUE", sign = k$sign)
  out <- ca_counts_to_agt(read("golden", k$folder, "counts.csv"), read("golden", k$folder, "dates.csv"), options, name = k$name)
  want <- block(read("golden", k$folder, paste0("expected-", k$name, ".agt"))); got <- block(out$agt)
  check(length(got$rows) == length(want$rows), paste(k$name, "number of points"))
  check(all(abs(got$weights - want$weights) <= tol_eig), paste(k$name, "eigenvalues"))
  for (j in seq_along(want$rows)) {
    g <- got$rows[[j]]; w <- want$rows[[j]]
    check(g[1] == w[1], paste(k$name, "name", j))
    gc <- as.numeric(g[2:4]); wc <- as.numeric(w[2:4])
    if (k$skip_sign_check == "TRUE") { gc <- abs(gc); wc <- abs(wc) }  # sign = none: the sign is whatever svd() returns
    check(all(abs(gc - wc) <= tol_coord), paste(k$name, "coordinates of", w[1]))
    check(identical(g[5:7], w[5:7]), paste(k$name, "dates of", w[1]))
  }
  cat(sprintf("ok  %-14s %d points\n", k$name, length(want$rows)))
}
check(ca_sha256("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "sha256")
check(inherits(try(ca_options(minTypes = 2), silent = TRUE), "try-error"), "unknown options are refused")
if (failures) quit(status = 1)
cat("all golden tests passed\n")

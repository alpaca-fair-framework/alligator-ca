# The golden files of alligator-ca (copied into inst/extdata/golden by tools/make_golden.py).
golden_dir <- function() system.file("extdata", "golden", package = "alligatorca")

read_text <- function(...) paste(readLines(file.path(golden_dir(), ...), warn = FALSE, encoding = "UTF-8"), collapse = "\n")

# The data block of an AGT file (the provenance record is not compared).
agt_block <- function(agt) {
  lines <- strsplit(agt, "\n", fixed = TRUE)[[1]]
  stop_at <- match("#provenance", lines, nomatch = length(lines) + 1L) - 1L
  list(weights = as.numeric(strsplit(substring(lines[3], 2), "|", fixed = TRUE)[[1]]),
       rows = strsplit(lines[(match("#data", lines) + 2L):stop_at], "\t", fixed = TRUE))
}

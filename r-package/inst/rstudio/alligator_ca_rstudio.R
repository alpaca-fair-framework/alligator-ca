# alligator-ca in RStudio: counts and dates in, AGT file out.
# Open this file in RStudio, change the settings below, press "Source". Nothing has to be installed.
#
# The same settings drive the Python and JavaScript versions (spec/SPEC.md).

# ---- the package: installed, or sourced from this repository ---------------------------------------
if (!requireNamespace("alligatorca", quietly = TRUE)) {
  for (f in list.files(file.path("r-package", "R"), full.names = TRUE)) source(f)
} else library(alligatorca)

# ---- settings -----------------------------------------------------------------------------------
counts_file <- "golden/romanempire/counts.csv"   # list: type, unit, count   (or a matrix, layout = "matrix")
dates_file  <- "golden/romanempire/dates.csv"    # header: name, from, to, fixed
output_file <- "romanempire.agt"
name        <- "romanempire"                     # kept in the provenance record

options <- ca_options(
  layout    = "list",     # "list" or "matrix"
  separator = "\t",       # "\t", ",", ";" or " "
  swap      = FALSE,      # TRUE: swap type and unit
  min_types = 1,          # a type must occur in at least this many units (ADP service: 2)
  min_units = 1,          # a unit must hold at least this many types   (ADP service: 2)
  coords    = "both",     # points written: "both", "row" (types) or "col" (units)
  weights   = "eigen",    # "eigen" or "equal"
  precision = 4           # decimals of the coordinates
)

# ---- run ----------------------------------------------------------------------------------------
read_text <- function(path) rawToChar(readBin(path, "raw", file.size(path)))
result <- ca_counts_to_agt(read_text(counts_file), read_text(dates_file), options, name = name)
for (w in result$warnings) warning(w, call. = FALSE)
if (nzchar(result$agt)) {
  writeBin(charToRaw(result$agt), output_file)   # LF line ends and UTF-8 on every system
  cat("written:", output_file, "\n")
} else {
  writeBin(charToRaw(result$dates_template), "dates_template.csv")
  cat("no dates given: dates_template.csv is the form to fill in\n")
}
str(result$summary)

test_that("every golden case comes out as the reference has it", {
  cases <- read.delim(file.path(golden_dir(), "cases.tsv"), stringsAsFactors = FALSE, colClasses = "character")
  expect_gt(nrow(cases), 0)
  for (i in seq_len(nrow(cases))) {
    k <- cases[i, ]
    options <- ca_options(min_types = as.numeric(k$min_types), min_units = as.numeric(k$min_units), coords = k$coords,
                          weights = k$weights, precision = as.numeric(k$precision), swap = k$swap == "TRUE", sign = k$sign)
    out <- ca_counts_to_agt(read_text(k$folder, "counts.csv"), read_text(k$folder, "dates.csv"), options, name = k$name)
    want <- agt_block(read_text(k$folder, paste0("expected-", k$name, ".agt")))
    got <- agt_block(out$agt)
    expect_equal(length(got$rows), length(want$rows), info = k$name)
    expect_lte(max(abs(got$weights - want$weights)), 0.0000015)
    for (j in seq_along(want$rows)) {
      g <- got$rows[[j]]; w <- want$rows[[j]]
      expect_identical(g[1], w[1], info = paste(k$name, j))
      gc <- as.numeric(g[2:4]); wc <- as.numeric(w[2:4])
      if (k$skip_sign_check == "TRUE") { gc <- abs(gc); wc <- abs(wc) }  # sign = "none": whatever svd() returns
      expect_lte(max(abs(gc - wc)), 0.00015, label = paste(k$name, "coordinates of", w[1]))
      expect_identical(g[5:7], w[5:7], info = paste(k$name, "dates of", w[1]))
    }
  }
})

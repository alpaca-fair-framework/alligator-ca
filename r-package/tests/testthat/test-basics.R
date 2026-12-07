test_that("sha256 matches the known vectors", {
  expect_identical(ca_sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
  expect_identical(ca_sha256(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")
})

test_that("unknown options are refused", {
  expect_error(ca_options(minTypes = 2), "unknown option 'minTypes'")
  expect_identical(ca_options(min_types = 2)$min_types, 2)
})

test_that("the example of the manual runs and gives an AGT file", {
  counts <- "a\tx\t3\na\ty\t1\nb\tx\t2\nb\ty\t5\nc\tx\t1\nc\ty\t1\nc\tz\t4\nd\tz\t2\nd\ty\t1\n"
  dates <- "name,from,to,fixed\nx,10,50,fixed\ny,40,90,fixed\nz,9999,9999,floating\n"
  out <- ca_counts_to_agt(counts, dates, ca_options(embed = FALSE))
  expect_match(out$agt, "^#9999\n#true\n#", perl = TRUE)
  expect_false(grepl("#provenance", out$agt, fixed = TRUE))
})

test_that("without dates there is a form to fill in", {
  out <- ca_counts_to_agt(read_text("small", "counts.csv"), "", ca_options(min_types = 1))
  expect_true(!is.null(out$dates_template))
})

test_that("the result does not depend on the order of the input", {
  lines <- strsplit(read_text("potterlimes", "counts.csv"), "\n", fixed = TRUE)[[1]]
  shuffled <- paste(c(lines[1], rev(lines[-1])), collapse = "\n")
  o <- ca_options(min_types = 2, min_units = 2, embed = FALSE)
  d <- read_text("potterlimes", "dates.csv")
  expect_identical(ca_counts_to_agt(shuffled, d, o)$agt, ca_counts_to_agt(paste(lines, collapse = "\n"), d, o)$agt)
})

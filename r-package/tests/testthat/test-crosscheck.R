# Against the two reference implementations, up to the sign of each axis (packages 'ca' and 'FactoMineR').
test_that("the coordinates are those of ca::ca() and FactoMineR::CA()", {
  skip_on_cran()
  skip_if_not_installed("ca")
  skip_if_not_installed("FactoMineR")
  table <- ca_read_table(read_text("potterlimes", "counts.csv"), ca_options(min_types = 2, min_units = 2))
  mine <- ca_analyse(table, 3, "maxabs")$analysis
  n <- matrix(0, length(table$rows), length(table$cols), dimnames = list(table$rows, table$cols))
  n[cbind(match(table$cells$kind, table$rows), match(table$cells$unit, table$cols))] <- table$cells$count
  # largest difference up to the sign of each axis, the other implementation aligned by names (not by position)
  gap <- function(a, b) {
    b <- b[rownames(a), seq_len(ncol(a)), drop = FALSE]
    max(sapply(seq_len(ncol(a)), function(k) min(max(abs(a[, k] - b[, k])), max(abs(a[, k] + b[, k])))))
  }
  ref <- ca::ca(n, nd = 3)
  fm <- FactoMineR::CA(n, ncp = 3, graph = FALSE)
  rc <- ref$rowcoord[, 1:3] %*% diag(ref$sv[1:3]); rownames(rc) <- ref$rownames
  cc <- ref$colcoord[, 1:3] %*% diag(ref$sv[1:3]); rownames(cc) <- ref$colnames
  expect_lt(max(abs(mine$eigenvalues - ref$sv[1:3]^2)), 1e-10)
  expect_lt(gap(mine$rows, rc), 1e-8)
  expect_lt(gap(mine$cols, cc), 1e-8)
  expect_lt(max(abs(mine$eigenvalues - fm$eig[1:3, 1])), 1e-10)
  # FactoMineR's own SVD routine differs from svd() by about 1e-8 in newer versions: 1e-6 is far below anything that matters
  expect_lt(gap(mine$rows, fm$row$coord), 1e-6)
  expect_lt(gap(mine$cols, fm$col$coord), 1e-6)
})

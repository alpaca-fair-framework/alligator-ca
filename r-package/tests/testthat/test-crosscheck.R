# Against the two reference implementations, up to the sign of each axis (packages 'ca' and 'FactoMineR').
test_that("the coordinates are those of ca::ca() and FactoMineR::CA()", {
  skip_on_cran()
  skip_if_not_installed("ca")
  skip_if_not_installed("FactoMineR")
  table <- ca_read_table(read_text("potterlimes", "counts.csv"), ca_options(min_types = 2, min_units = 2))
  mine <- ca_analyse(table, 3, "maxabs")$analysis
  n <- matrix(0, length(table$rows), length(table$cols), dimnames = list(table$rows, table$cols))
  n[cbind(match(table$cells$kind, table$rows), match(table$cells$unit, table$cols))] <- table$cells$count
  same_up_to_sign <- function(a, b) all(sapply(seq_len(ncol(a)), function(k) min(max(abs(a[, k] - b[, k])), max(abs(a[, k] + b[, k]))) < 1e-8))
  ref <- ca::ca(n, nd = 3)
  fm <- FactoMineR::CA(n, ncp = 3, graph = FALSE)
  expect_lt(max(abs(mine$eigenvalues - ref$sv[1:3]^2)), 1e-10)
  expect_true(same_up_to_sign(mine$rows, ref$rowcoord[, 1:3] %*% diag(ref$sv[1:3])))
  expect_true(same_up_to_sign(mine$cols, ref$colcoord[, 1:3] %*% diag(ref$sv[1:3])))
  expect_lt(max(abs(mine$eigenvalues - fm$eig[1:3, 1])), 1e-10)
  expect_true(same_up_to_sign(mine$rows, fm$row$coord[, 1:3]))
  expect_true(same_up_to_sign(mine$cols, fm$col$coord[, 1:3]))
})

# Correspondence analysis, step 1 of the Alligator: a table of counts and a list of dates become
# an AGT file. Base R only. Same maths, same options and same results as the Python and the
# JavaScript versions of alligator-ca (see spec/SPEC.md); all three are held to golden/.
#
#   P = N / sum(N);  r, c = row and column sums of P;  S = (P - r c') / sqrt(r c')
#   S = U d V' (svd);  eigenvalue = d^2;  rows F = U d / sqrt(r);  columns G = V d / sqrt(c)

ca_version <- "0.1.0"

#' All options with their defaults; `...` overrides them.
#' @param ... named overrides, e.g. `min_types = 2`
#' @export
ca_options <- function(...) {
  options <- list(
    layout = "list", separator = "\t", quote = "\"", header = NA, swap = FALSE,
    min_types = 1, min_units = 1, duplicates = "last", dims = 3, coords = "both",
    sign = "maxabs", weights = "eigen", floating_value = "9999", precision = 4, embed = TRUE
  )
  given <- list(...)
  unknown <- setdiff(names(given), names(options))
  if (length(unknown)) stop("unknown option ", paste0("'", unknown, "'", collapse = ", "), call. = FALSE)
  for (n in names(given)) options[[n]] <- given[[n]]
  options
}

ca_fail <- function(...) stop(paste0(...), call. = FALSE)

ca_number <- function(text) {
  t <- sub(",", ".", trimws(text), fixed = TRUE)
  ok <- grepl("^[+-]?([0-9]+\\.?[0-9]*|\\.[0-9]+)([eE][+-]?[0-9]+)?$", t)
  ifelse(ok, suppressWarnings(as.numeric(t)), NA_real_)
}

ca_split_line <- function(line, sep, quote) {
  if (!nzchar(quote) || !grepl(quote, line, fixed = TRUE)) {
    fields <- strsplit(line, sep, fixed = TRUE)[[1]]
    if (endsWith(line, sep)) fields <- c(fields, "")
    if (!length(fields)) fields <- ""
    return(fields)
  }
  chars <- strsplit(line, "", fixed = TRUE)[[1]]
  fields <- character(); cell <- character(); inq <- FALSE; start <- TRUE; i <- 1L
  while (i <= length(chars)) {
    ch <- chars[i]
    if (inq) {
      if (ch == quote) {
        if (i < length(chars) && chars[i + 1L] == quote) { cell <- c(cell, quote); i <- i + 1L } else inq <- FALSE
      } else cell <- c(cell, ch)
    } else if (ch == quote && start) { inq <- TRUE; start <- FALSE
    } else if (ch == sep) { fields <- c(fields, paste(cell, collapse = "")); cell <- character(); start <- TRUE
    } else if (ch == " " && sep == " " && start) { # skip initial space, as the other versions do
    } else { cell <- c(cell, ch); start <- FALSE }
    i <- i + 1L
  }
  c(fields, paste(cell, collapse = ""))
}

ca_lines <- function(text, options) {
  text <- sub("^\xef\xbb\xbf", "", text, useBytes = TRUE)
  raw <- strsplit(text, "\r\n|\n|\r")[[1]]
  rows <- lapply(raw, function(l) trimws(ca_split_line(l, options$separator, options$quote)))
  Filter(function(r) any(nzchar(r)), rows)
}

ca_key <- function(kind, unit) paste(kind, unit, sep = "\001")
ca_sorted <- function(x) sort(unique(x), method = "radix")  # C locale: the same order everywhere

#' Read a list (type, unit, count) or a matrix and apply the minima.
#' @export
ca_read_table <- function(text, options = ca_options()) {
  rows <- ca_lines(text, options)
  if (!length(rows)) ca_fail("the table of counts is empty")
  kinds <- character(); units <- character(); counts <- numeric()
  add <- function(k, u, n) { kinds <<- c(kinds, k); units <<- c(units, u); counts <<- c(counts, n) }
  if (options$layout == "matrix") {
    header <- !identical(options$header, FALSE)
    names_ <- if (header) rows[[1]][-1] else paste0("unit", seq_len(length(rows[[1]]) - 1L))
    body <- if (header) rows[-1] else rows
    for (index in seq_along(body)) {
      line <- body[[index]]; line_no <- index + if (header) 1L else 0L
      for (j in seq_along(names_)) {
        if (j + 1L > length(line)) next
        cell <- line[j + 1L]
        n <- if (nzchar(cell)) ca_number(cell) else 0
        if (is.na(n)) ca_fail("line ", line_no, ": \"", cell, "\" is not a number")
        if (n > 0) add(line[1], names_[j], n)
      }
    }
  } else if (options$layout == "list") {
    header <- options$header
    if (is.na(header)) header <- length(rows[[1]]) >= 3 && is.na(ca_number(rows[[1]][3]))
    for (index in seq_along(rows)) {
      line <- rows[[index]]
      if (header && index == 1L) next
      if (length(line) < 3) ca_fail("line ", index, ": three columns are needed (type, unit, incidences), found ", length(line), " -- is the field separator right?")
      n <- ca_number(line[3])
      if (is.na(n)) ca_fail("line ", index, ": \"", line[3], "\" is not a number")
      if (n > 0) add(line[1], line[2], n)
    }
  } else ca_fail("unknown layout \"", options$layout, "\": use 'list' or 'matrix'")
  if (isTRUE(options$swap)) { tmp <- kinds; kinds <- units; units <- tmp }

  keys <- ca_key(kinds, units); ukeys <- unique(keys); idx <- match(keys, ukeys)
  repeated <- length(keys) - length(ukeys)
  value <- if (options$duplicates == "sum") as.numeric(tapply(counts, idx, sum)) else counts[length(idx) + 1L - match(seq_along(ukeys), rev(idx))]
  notes <- character()
  if (repeated) notes <- sprintf("%d type/unit pairs occur more than once; the counts are %s", repeated,
    if (options$duplicates == "sum") "added up" else "overwritten, as the R script does")
  first <- match(seq_along(ukeys), idx)
  tab <- data.frame(kind = kinds[first], unit = units[first], count = value, stringsAsFactors = FALSE, row.names = NULL)
  read <- nrow(tab)
  minima <- ca_apply_minima(tab, options$min_types, options$min_units)
  tab <- minima$table
  list(rows = ca_sorted(tab$kind), cols = ca_sorted(tab$unit), cells = tab, read = read, kept = nrow(tab),
       notes = notes, discarded = minima$discarded, repeated = repeated)
}

ca_apply_minima <- function(tab, min_types, min_units) {
  discarded <- list()
  while (min_types > 1 || min_units > 1) {
    in_units <- table(tab$kind); of_types <- table(tab$unit)
    gone_types <- ca_sorted(names(in_units)[in_units < min_types])
    gone_units <- ca_sorted(names(of_types)[of_types < min_units])
    if (!length(gone_types) && !length(gone_units)) break
    for (k in gone_types) discarded[[length(discarded) + 1L]] <- list(kind = "type", name = k,
      reason = sprintf("occurs in %d unit(s); the minimum is %s", in_units[[k]], format(min_types)))
    for (u in gone_units) discarded[[length(discarded) + 1L]] <- list(kind = "unit", name = u,
      reason = sprintf("holds %d type(s); the minimum is %s", of_types[[u]], format(min_units)))
    tab <- tab[!(tab$kind %in% gone_types) & !(tab$unit %in% gone_units), , drop = FALSE]
  }
  list(table = tab, discarded = discarded)
}

#' Correspondence analysis of a table; returns list(analysis, warnings).
#' @export
ca_analyse <- function(table, dims = 3, sign = "maxabs") {
  rows <- table$rows; cols <- table$cols; warnings <- character()
  if (length(rows) < 2 || length(cols) < 2)
    ca_fail("a correspondence analysis needs at least two types and two units, found ", length(rows), " and ",
            length(cols), " after the minimum conditions")
  n <- matrix(0, length(rows), length(cols), dimnames = list(rows, cols))
  n[cbind(match(table$cells$kind, rows), match(table$cells$unit, cols))] <- table$cells$count
  p <- n / sum(n); r <- rowSums(p); c <- colSums(p)
  s <- (p - outer(r, c)) / sqrt(outer(r, c))
  d <- svd(s)
  values <- d$d^2
  top <- if (length(values)) values[1] else 0
  keep <- which(seq_along(values) <= dims & values > 1e-12 * max(top, 1e-300))
  if (length(keep) < dims) warnings <- sprintf("the table has only %d informative axes; the missing ones are written as 0", length(keep))
  pad <- function(m) { out <- matrix(0, nrow(m), dims); if (length(keep)) out[, seq_along(keep)] <- m[, keep, drop = FALSE]; out }
  row_f <- pad(d$u %*% diag(d$d, length(d$d)) / sqrt(r))
  col_f <- pad(d$v %*% diag(d$d, length(d$d)) / sqrt(c))
  dimnames(row_f) <- list(rows, NULL); dimnames(col_f) <- list(cols, NULL)
  eig <- c(values[keep], rep(0, dims - length(keep)))
  flipped <- character()
  if (sign == "maxabs") {
    for (axis in seq_len(dims)) {
      all <- c(row_f[, axis], col_f[, axis])
      position <- which.max(abs(all))  # first maximum: rows before columns, lowest index
      if (all[position] < 0) {
        flipped <- c(flipped, if (axis <= 3) c("x", "y", "z")[axis] else as.character(axis))
        row_f[, axis] <- -row_f[, axis]; col_f[, axis] <- -col_f[, axis]
      }
    }
  } else if (sign != "none") ca_fail("unknown sign convention \"", sign, "\": use 'maxabs' or 'none'")
  list(analysis = list(rows = row_f, cols = col_f, eigenvalues = eig, inertia = sum(values),
                       flipped = flipped, sign_used = sign), warnings = warnings)
}

#' dates.csv: a header with name, from, to and optionally fixed.
#' @export
ca_read_dates <- function(text, separator = NULL) {
  text <- sub("^\xef\xbb\xbf", "", text, useBytes = TRUE)
  raw <- strsplit(text, "\r\n|\n|\r")[[1]]
  first <- if (nzchar(trimws(text))) raw[1] else ""
  if (is.null(separator)) {
    count <- function(ch) lengths(regmatches(first, gregexpr(ch, first, fixed = TRUE)))
    counts <- vapply(c(",", ";", "\t"), count, integer(1)); separator <- c(",", ";", "\t")[which.max(counts)]
  }
  table <- Filter(length, lapply(raw, function(l) if (nzchar(l)) ca_split_line(l, separator, "\"") else character()))
  header <- if (length(table)) table[[1]] else character()
  fields <- tolower(trimws(header))
  for (needed in c("name", "from", "to")) if (!(needed %in% fields))
    ca_fail("the dates need a header line with the columns name, from, to (and fixed); found: ",
            if (length(header)) paste(header, collapse = ", ") else "nothing")
  cell <- function(line, field) { i <- match(field, fields); if (is.na(i) || i > length(line)) "" else trimws(line[i]) }
  out <- list()
  for (line in table[-1]) {
    name <- cell(line, "name"); if (!nzchar(name)) next
    item <- list(name = name, from = cell(line, "from"), to = cell(line, "to"), fixed = cell(line, "fixed"))
    for (column in c("from", "to")) if (nzchar(item[[column]]) && is.na(ca_number(item[[column]])))
      ca_fail("dates, \"", name, "\": '", column, "' is not a number: \"", item[[column]], "\" (a stray tab or a decimal comma?)")
    out[[length(out) + 1L]] <- item
  }
  out
}

#' A dates.csv to fill in: one line per point, everything floating.
#' @export
ca_dates_template <- function(names, floating_value = "9999")
  paste0(paste(c("name,from,to,fixed", sprintf("%s,%s,%s,floating", names, floating_value, floating_value)), collapse = "\n"), "\n")

ca_flag <- function(item, floating_value) {
  if (nzchar(item$fixed)) return(item$fixed)
  both <- nzchar(item$from) && item$from != floating_value && nzchar(item$to) && item$to != floating_value
  if (both) "fixed" else "floating"
}

ca_coordinate <- function(value, precision) {
  text <- sprintf(paste0("%.", precision, "f"), value)
  if (startsWith(text, "-") && as.numeric(text) == 0) substring(text, 2) else text
}

ca_points <- function(analysis, coords) {
  if (!(coords %in% c("row", "col", "both"))) ca_fail("unknown coords \"", coords, "\": use 'col', 'row' or 'both'")
  rbind(if (coords != "col") analysis$rows, if (coords != "row") analysis$cols)
}

#' Join the coordinates with the dates and write the file; returns list(text, warnings, summary).
#' @export
ca_build_agt <- function(analysis, dates, options, strict = FALSE) {
  points <- ca_points(analysis, options$coords); warnings <- character()
  names_ <- vapply(dates, function(i) i$name, character(1))
  missing <- names_[!(names_ %in% rownames(points))]
  if (length(missing)) {
    text <- sprintf("%d dated names are not points of the analysis and are left out: %s", length(missing), paste(utils::head(missing, 5), collapse = ", "))
    if (strict) ca_fail(text)
    warnings <- paste0(text, if (length(missing) > 5) " ..." else "")
  }
  chosen <- dates[names_ %in% rownames(points)]
  if (!length(chosen)) ca_fail("no name of the dates table matches a point of the analysis; check that names are spelled alike and that type and unit are not swapped")
  if (!any(vapply(chosen, function(i) ca_flag(i, options$floating_value) == "fixed", logical(1))))
    ca_fail("no point of the dates table has a date: every line is floating, so the transformation has nothing to take a date from; fill in from and to for at least some lines (the table you get without dates is only a form to fill in)")
  eig <- analysis$eigenvalues
  weights <- if (options$weights == "equal") "1.0|1.0|1.0" else if (options$weights == "eigen")
    paste(sprintf("%.6f", eig[1:3]), collapse = "|") else ca_fail("unknown weights \"", options$weights, "\": use 'eigen' or 'equal'")
  lines <- c(paste0("#", options$floating_value), "#true", paste0("#", weights), "#data", paste(c("name", "x", "y", "z", "von", "bis", "fixed"), collapse = "\t"))
  for (item in chosen) {
    xyz <- vapply(points[item$name, 1:3], ca_coordinate, character(1), precision = options$precision)
    lines <- c(lines, paste(c(item$name, xyz, item$from, item$to, ca_flag(item, options$floating_value)), collapse = "\t"))
  }
  list(text = paste0(paste(lines, collapse = "\n"), "\n"), warnings = warnings,
       summary = list(points = length(chosen), left_out = nrow(points) - length(chosen),
                      eigenvalues = round(eig[1:3], 6)))
}

ca_provenance <- function(counts, dates, options, table, analysis, summary, left_out, undated, name) {
  eig <- analysis$eigenvalues
  names_ <- c(tab = "tab", comma = "comma", semicolon = "semicolon", space = "space")
  sep <- c("\t" = "tab", "," = "comma", ";" = "semicolon", " " = "space")[options$separator]
  quote <- c("\"" = "double", "'" = "single")[options$quote]
  list(
    format = 1L,
    software = list(name = "alligator-ca", version = ca_version, language = "r"),
    method = "correspondence analysis, principal coordinates (Benzecri); after the R script of the ADP service by Allard Mees (FactoMineR CA)",
    name = if (is.null(name)) "" else name,
    input = list(counts_sha256 = ca_sha256(counts), dates_sha256 = ca_sha256(dates), entries = summary$entries,
                 entries_kept = summary$kept, types = summary$types, units = summary$units, pairs_repeated = table$repeated),
    settings = list(layout = options$layout, field_separator = if (is.na(sep)) options$separator else unname(sep),
                    text_delimiter = if (is.na(quote)) options$quote else unname(quote),
                    header = if (is.na(options$header)) "detected" else options$header,
                    swap_type_and_unit = isTRUE(options$swap), minimum_for_types = options$min_types,
                    minimum_for_units = options$min_units, repeated_pairs = options$duplicates,
                    points_written = options$coords, sign_convention = analysis$sign_used, weights = options$weights,
                    decimals = options$precision, floating_value = options$floating_value, axes = options$dims),
    result = list(eigenvalues = as.list(round(eig, 6)), inertia = round(analysis$inertia, 6),
                  explained_percent = as.list(if (analysis$inertia) round(100 * eig / analysis$inertia, 2) else 0 * eig),
                  axes_turned = as.list(analysis$flipped), points_written = summary$points),
    discarded = list(by_minimum = table$discarded, analysed_without_date = as.list(undated), dated_without_point = as.list(left_out))
  )
}

#' Everything in one call: the text of the counts and of the dates in, an AGT file out.
#' @param counts,dates the text (not the file name) of both tables
#' @param options see [ca_options()]
#' @return list(agt, dates_template, warnings, summary, provenance)
#' @export
ca_counts_to_agt <- function(counts, dates, options = ca_options(), dates_separator = NULL, strict = FALSE, name = NULL) {
  options <- do.call(ca_options, options)
  table <- ca_read_table(counts, options)
  res <- ca_analyse(table, options$dims, options$sign); analysis <- res$analysis
  summary <- list(entries = table$read, kept = table$kept, types = length(table$rows), units = length(table$cols),
                  inertia = round(analysis$inertia, 6))
  if (!nzchar(trimws(dates))) {
    return(list(agt = "", dates_template = ca_dates_template(ca_sorted(rownames(ca_points(analysis, options$coords))), options$floating_value),
                warnings = c(res$warnings, table$notes), summary = summary, provenance = NULL))
  }
  parsed <- ca_read_dates(dates, dates_separator)
  built <- ca_build_agt(analysis, parsed, options, strict)
  summary <- c(summary, built$summary)
  points <- rownames(ca_points(analysis, options$coords))
  dated <- vapply(parsed, function(i) i$name, character(1))
  record <- ca_provenance(counts, dates, options, table, analysis, summary, ca_sorted(dated[!(dated %in% points)]),
                          ca_sorted(points[!(points %in% dated)]), name)
  agt <- if (isTRUE(options$embed)) paste0(built$text, "#provenance\n", ca_json(record), "\n") else built$text
  list(agt = agt, dates_template = "", warnings = c(res$warnings, table$notes, built$warnings), summary = summary, provenance = record)
}

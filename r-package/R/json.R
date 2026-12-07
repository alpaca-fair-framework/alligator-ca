# JSON as Python writes it with indent=2, sort_keys=True, ensure_ascii=False. Named list = object, unnamed = array.
ca_jstring <- function(x) {
  x <- gsub("\\", "\\\\", x, fixed = TRUE); x <- gsub("\"", "\\\"", x, fixed = TRUE)
  x <- gsub("\n", "\\n", x, fixed = TRUE); x <- gsub("\t", "\\t", x, fixed = TRUE); x <- gsub("\r", "\\r", x, fixed = TRUE)
  paste0("\"", x, "\"")
}

ca_jscalar <- function(x) {
  if (is.logical(x)) return(if (is.na(x)) "null" else if (x) "true" else "false")
  if (is.numeric(x)) {
    if (x == round(x) && abs(x) < 1e15) return(format(x, scientific = FALSE, trim = TRUE))
    return(format(x, digits = 15, scientific = FALSE, trim = TRUE))
  }
  ca_jstring(as.character(x))
}

ca_json <- function(value, indent = "") {
  if (is.list(value)) {
    inner <- paste0(indent, "  ")
    if (!is.null(names(value))) {
      if (!length(value)) return("{}")
      keys <- sort(names(value), method = "radix")
      body <- vapply(keys, function(k) paste0(inner, ca_jstring(k), ": ", ca_json(value[[k]], inner)), character(1))
      return(paste0("{\n", paste(body, collapse = ",\n"), "\n", indent, "}"))
    }
    if (!length(value)) return("[]")
    body <- vapply(value, function(v) paste0(inner, ca_json(v, inner)), character(1))
    return(paste0("[\n", paste(body, collapse = ",\n"), "\n", indent, "]"))
  }
  if (length(value) != 1L) return(ca_json(as.list(value), indent))
  ca_jscalar(value)
}

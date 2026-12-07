# SHA-256 of a string (UTF-8) in base R: tools::sha256sum where R has it (4.5 and later), else a
# plain implementation on 16-bit halves, which is exact in doubles and plenty fast for our files.
#' @export
ca_sha256 <- function(text) {
  bytes <- as.integer(charToRaw(enc2utf8(text)))
  if (exists("sha256sum", envir = asNamespace("tools"), inherits = FALSE)) {
    file <- tempfile(); on.exit(unlink(file)); writeBin(as.raw(bytes), file)
    return(unname(getExportedValue("tools", "sha256sum")(file)))
  }
  ca_sha256_plain(bytes)
}

ca_sha256_plain <- function(bytes) {
  two32 <- 4294967296
  hi <- function(x) x %/% 65536; lo <- function(x) x %% 65536
  join <- function(h, l) h * 65536 + l
  xor32 <- function(a, b) join(bitwXor(hi(a), hi(b)), bitwXor(lo(a), lo(b)))
  and32 <- function(a, b) join(bitwAnd(hi(a), hi(b)), bitwAnd(lo(a), lo(b)))
  not32 <- function(a) two32 - 1 - a
  rotr <- function(x, n) (x %/% 2^n) + (x %% 2^n) * 2^(32 - n)
  shr <- function(x, n) x %/% 2^n
  add <- function(...) Reduce(`+`, list(...)) %% two32
  primes <- integer(); candidate <- 2L
  while (length(primes) < 64) { if (all(candidate %% primes[primes * primes <= candidate] != 0)) primes <- c(primes, candidate); candidate <- candidate + 1L }
  K <- floor((primes^(1 / 3) %% 1) * two32); H <- floor((primes[1:8]^0.5 %% 1) * two32)
  length_ <- length(bytes)
  padded <- c(bytes, 128L, rep(0L, (55 - length_) %% 64))
  bits <- length_ * 8
  padded <- c(padded, as.integer(c(bits %/% two32 %/% 16777216, bits %/% two32 %/% 65536, bits %/% two32 %/% 256, bits %/% two32,
                                   bits %% two32 %/% 16777216, bits %% two32 %/% 65536, bits %% two32 %/% 256, bits %% 256)) %% 256L)
  for (offset in seq(0, length(padded) - 1, by = 64)) {
    w <- numeric(64)
    for (i in 0:15) { b <- padded[offset + i * 4 + 1:4]; w[i + 1] <- ((b[1] * 256 + b[2]) * 256 + b[3]) * 256 + b[4] }
    for (i in 17:64) {
      s0 <- xor32(xor32(rotr(w[i - 15], 7), rotr(w[i - 15], 18)), shr(w[i - 15], 3))
      s1 <- xor32(xor32(rotr(w[i - 2], 17), rotr(w[i - 2], 19)), shr(w[i - 2], 10))
      w[i] <- add(w[i - 16], s0, w[i - 7], s1)
    }
    v <- H
    for (i in 1:64) {
      e <- v[5]; a <- v[1]
      t1 <- add(v[8], xor32(xor32(rotr(e, 6), rotr(e, 11)), rotr(e, 25)), xor32(and32(e, v[6]), and32(not32(e), v[7])), K[i], w[i])
      t2 <- add(xor32(xor32(rotr(a, 2), rotr(a, 13)), rotr(a, 22)), xor32(xor32(and32(a, v[2]), and32(a, v[3])), and32(v[2], v[3])))
      v <- c(add(t1, t2), v[1:3], add(v[4], t1), v[5:7])
    }
    H <- add(H, v) %% two32
  }
  paste(sprintf("%04x%04x", as.integer(hi(H)), as.integer(lo(H))), collapse = "")
}

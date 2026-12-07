\name{ca_counts_to_agt}
\alias{ca_counts_to_agt}
\alias{ca_options}
\alias{ca_read_table}
\alias{ca_analyse}
\alias{ca_read_dates}
\alias{ca_build_agt}
\alias{ca_dates_template}
\alias{ca_sha256}
\title{Correspondence analysis for the Alligator (step 1)}
\description{
  A table of counts (types by units) and a list of dates become an AGT file. Base R only.
  The three steps are also available one by one: \code{ca_read_table}, \code{ca_analyse},
  \code{ca_build_agt}.
}
\usage{
ca_counts_to_agt(counts, dates, options = ca_options(), dates_separator = NULL,
                 strict = FALSE, name = NULL)
ca_options(...)
ca_read_table(text, options = ca_options())
ca_analyse(table, dims = 3, sign = "maxabs")
ca_read_dates(text, separator = NULL)
ca_build_agt(analysis, dates, options, strict = FALSE)
ca_dates_template(names, floating_value = "9999")
ca_sha256(text)
}
\arguments{
  \item{counts, dates, text}{the \emph{text} of the tables (use \code{rawToChar(readBin(path, "raw", file.size(path)))}), not file names.}
  \item{options}{a list made by \code{ca_options()}; see \code{spec/SPEC.md} for every setting.}
  \item{...}{named overrides of the defaults of \code{ca_options}, e.g. \code{min_types = 2}.}
  \item{table, analysis}{results of \code{ca_read_table} and \code{ca_analyse}.}
  \item{dims}{number of axes, 3.}
  \item{sign}{\code{"maxabs"}: every axis is turned so that its coordinate of largest absolute value is positive; \code{"none"}: as \code{svd()} returns it.}
  \item{dates_separator, separator}{field separator of the dates; found automatically if \code{NULL}.}
  \item{strict}{stop instead of warning when dated names are no point of the analysis.}
  \item{name}{name of the data set, kept in the provenance record.}
  \item{names, floating_value}{points of the analysis and the value that marks a floating date.}
}
\value{
  \code{ca_counts_to_agt} returns a list with \code{agt} (the file as one string, LF line ends),
  \code{dates_template} (when no dates were given), \code{warnings}, \code{summary} and \code{provenance}.
}
\details{
  \eqn{P = N / \sum N}, masses \eqn{r, c}, \eqn{S = (P - r c') / \sqrt{r c'}}, \eqn{S = U d V'}
  (\code{svd}), eigenvalue \eqn{d^2}, rows \eqn{U d / \sqrt{r}}, columns \eqn{V d / \sqrt{c}}.
  Same coordinates as \code{FactoMineR::CA()}.
}
\examples{
counts <- "a\tx\t3\na\ty\t1\nb\tx\t2\nb\ty\t5\nc\tx\t1\nc\ty\t1\nc\tz\t4\nd\tz\t2\nd\ty\t1\n"
dates <- "name,from,to,fixed\nx,10,50,fixed\ny,40,90,fixed\nz,9999,9999,floating\n"
cat(ca_counts_to_agt(counts, dates, ca_options(embed = FALSE))$agt)
}

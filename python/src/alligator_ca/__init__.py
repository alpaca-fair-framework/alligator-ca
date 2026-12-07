"""alligator-ca: correspondence analysis for the Alligator (step 1), in Python."""

__version__ = "0.1.0"

from alligator_ca.core import (  # noqa: E402
    Analysis,
    CaError,
    Options,
    SEPARATORS,
    Table,
    analyse,
    build_agt,
    counts_to_agt,
    dates_template,
    read_dates,
    read_table,
)

__all__ = [
    "Analysis", "CaError", "Options", "SEPARATORS", "Table", "analyse", "build_agt", "counts_to_agt",
    "dates_template", "read_dates", "read_table", "__version__",
]

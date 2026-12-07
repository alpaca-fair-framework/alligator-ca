# alligator-ca (Python)

Step 1 of the Alligator in Python: a table of counts and a list of dates become an AGT file.
Pure standard library, no dependencies. See the [repository README](../README.md) for the R and
JavaScript versions and [`spec/SPEC.md`](../spec/SPEC.md) for the maths and the options.

    pip install ./python
    alligator-ca golden/romanempire/counts.csv golden/romanempire/dates.csv -o romanempire.agt

    from alligator_ca import Options, counts_to_agt
    result = counts_to_agt(counts_text, dates_text, Options(min_types=2, min_units=2), name="mydata")
    open("mydata.agt", "w", encoding="utf-8", newline="\n").write(result["agt"])

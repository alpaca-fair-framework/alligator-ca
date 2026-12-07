# Primer — alligator-ca

Arbeitsplan für Schritt 1 des Alpaka-Frameworks: die Korrespondenzanalyse, die aus Zähltabelle und Datierungen
eine AGT-Datei macht. Dieses Repository ist der Ausgangspunkt („Spin-off") für Schritt 1; Schritt 2 liegt in
[alligator-engine](https://github.com/alpaca-fair-framework/alligator-engine), Schritt 3 in AMT.engine.

**So wird es benutzt.** In jedem Chat vollständig hochladen, dann genügt ein Satz: „Wir machen C2." Teil A gilt
immer, Teil B ist die Übersicht, Teil C beschreibt den einzelnen Schritt.

---

# Teil A — Immer gültig

## A1. Ausgangslage

| Was | Wo | Rolle |
|---|---|---|
| R-Skripte des ADP-Dienstes (Allard Mees) | `R/` | Ursprung; bleiben unverändert (`ca::ca()`, ChronoCongo-Skripte mit FactoMineR) |
| Beispieldaten, Formatbeschreibung | `data/`, `data/_format/agt.md` | bleiben |
| Python-Fassung | `python/` | aus `alligator-engine/py/alligator/ca.py`, ohne Abhängigkeiten |
| R-Paket `alligatorca` | `r-package/` | reines base-R (`svd()`), RStudio-Skript unter `inst/rstudio/` |
| JavaScript-Modul | `js/` | ES-Modul ohne Abhängigkeit, Browser und Node |
| Gold-Dateien | `golden/` | romanempire, potterlimes, zwei kleine Fälle; gemeinsame Wahrheit aller drei |
| Spezifikation | `spec/SPEC.md` | Mathematik, Optionen, AGT-Format, bekannte Unterschiede |

**Befunde (geprüft 2026-12-07).** R-Fassung stimmt mit `ca::ca()` und `FactoMineR::CA()` auf 1e-8 überein (bis
aufs Vorzeichen); alle drei Sprachen reproduzieren die Gold-Dateien innerhalb 1e-4. Die R-Version liest keine
Felder mit Zeilenumbruch in Anführungszeichen (Python und JavaScript schon).

## A2. Zielbild

    counts.csv + dates.csv ──► alligator-ca (R | Python | JS) ──► data.agt ──► alligator-engine ──► AMT.engine

Eigenschaften: (1) dieselbe Eingabe ergibt in allen drei Sprachen dieselbe AGT-Datei (Datenblock, 1e-4);
(2) kein Zeitstempel in der Ausgabe, zweimal laufen lassen ergibt dieselben Bytes; (3) keine Abhängigkeiten
im Kern; (4) jede Option heißt in allen Sprachen gleich (snake_case).

## A3. Querschnittsregeln

* Britisches Englisch in Code, README, Spezifikation; Deutsch nur im PRIMER.
* Python ist die Referenz; `python tools/make_golden.py` schreibt die Gold-Dateien, nichts anderes.
* Eine Änderung an Mathematik oder Optionen ändert zuerst `spec/SPEC.md`, dann alle drei Sprachen.
* Windows-Befehle in einer Zeile mit `&&`.

## A4. Beschlusslage

| Frage | Beschluss | seit |
|---|---|---|
| Wer führt: alligator-engine oder alligator-ca? | alligator-ca; `ca.py` zieht hierher, alligator-engine übernimmt es später per pip/Kopie und verlinkt hierher | 2026-12-07 |
| R-Kern | reines base-R (eigene CA über `svd()`, gleiche Mathematik, Vorzeichenregel); `ca` und FactoMineR nur als Gegenprobe (Suggests) | 2026-12-07 |
| JavaScript | reines JS, keine Abhängigkeit, ES-Modul, Jacobi 1:1 aus Python, kein Pyodide | 2026-12-07 |
| Gleichheit über Sprachen | gemeinsame Gold-Dateien (romanempire, potterlimes), Toleranz 1e-4, Vorzeichen: größter Betrag je Achse positiv | 2026-12-07 |
| Ordnername des R-Pakets | `r-package/` (nicht `r/`), weil `R/` mit den Altskripten unter Windows nicht von `r/` zu unterscheiden wäre | 2026-12-07 Vorschlag |
| Tags und Changelog | rückwirkende Tags `v0.0.1` (2021-05-27, 5a6ef38), `v0.0.2` (2022-07-29, d6adefc), `v0.1.0` (Commit nach der CI-Korrektur); Changelog aus der Git-Historie, Sophie liest gegen; Sophie C. Schmidt als Autorin | 2026-12-07 |
| Browser-Demo | Seite in `docs/` (GitHub Pages aus `/docs`), zweisprachig EN/DE in der Optik der Engine, alle Optionen als Formular, Ein-/Ausgabe per Datei, Text oder Drag-and-drop, 2D-Plot als SVG, AGT zum Herunterladen. Gestaltung (Kopfzeile, Menü, Palette, Roboto, Hell/Dunkel, Sprachumschalter) **kopiert aus alligator-engine** (`docs/assets/palette.css`, `site.css`, `site.js`, `docs/vendor/roboto/`, Stand v0.15.0); Start immer auf Englisch. Das JS-Modul liegt als **Kopie** in `docs/assets/`, erzeugt von `tools/sync_docs.py`; Node-Test und CI prüfen, dass sie dem Original gleicht | 2026-12-07 |
| Provenienz | `software.name = alligator-ca`, eigene Version, `software.language` je Sprache | 2026-12-07 Vorschlag |

# Teil B — Übersicht

| Schritt | Inhalt | Status |
|---|---|---|
| C1 | Python, R, JavaScript, Gold-Dateien, Spezifikation, Tests | erledigt 2026-12-07 |
| C2 | Verlinkung aus alligator-engine (README, Startseite, PRIMER) als Spin-off für Schritt 1 | offen |
| C3 | alligator-engine nutzt `alligator_ca` statt eigener `ca.py` | umgesetzt in alligator-engine (Kopie `py/alligator_ca/` mit `ORIGIN.json`, dünne Schicht für lapack, preview, report, plot_data) |
| C4 | Browser-Demo (GitHub Pages) mit dem JS-Modul | erledigt 2026-12-07 (Pages von Hand einschalten) |
| C5 | R-Paket für CRAN vorbereiten (Vignette, testthat, `R CMD check` ohne Hinweise) | umgesetzt (Einreichung bei CRAN noch nicht; ORCID und `cran-comments.md` vorher prüfen) |
| C6 | Alte R-Skripte nach `legacy-r/` verschieben (`git mv R legacy-r`) | offen, nur von Hand |

# Teil C — Die Schritte

## C1. Python, R, JavaScript (erledigt 2026-12-07)

Siehe A1 und `PATCH-README`. Tests: `pytest` (8), `node --test` (6), `Rscript r-package/tests/golden.R`,
`crosscheck.R`, `R CMD check`.

## C2. Verlinkung aus alligator-engine

README-Absatz „Schritt 1 (Korrespondenzanalyse) steht im Spin-off alligator-ca", Link auf der Startseite
(Deutsch und Englisch), Eintrag im PRIMER von alligator-engine.

## C3. alligator-engine nutzt alligator_ca

`alligator_ca` als Abhängigkeit oder Kopie; die Tests von alligator-engine (`tests/test_ca.py`) bleiben als
Gegenprobe; Provenienz-Name in den Gold-Dateien der Engine anpassen.

# Teil D — Offene Punkte

* Browser-Demo: Pages in den Repo-Einstellungen einschalten (Branch `main`, Ordner `/docs`); danach im Browser mit den Beispielen und eigenen Dateien ausprobieren.
* R: Felder mit Zeilenumbruch in Anführungszeichen; `testthat`-Tests für CRAN.
* Wo liegt die Dokumentation für Nutzer des ADP-Dienstes (Verweis auf `www4.leiza.de/adp/`)?

# OpenCC round-trip review

Sentences whose s2twp → tw2sp round trip does not return the original, or that miss the traditional
form of one of their words (幹 for 乾). s2twp also swaps mainland terms for Taiwan ones, so some rows
are expected; fix real errors in `trad_overrides.yaml`.

| ID | Simplified | Traditional | Round trip |
|---|---|---|---|

English | Polski: this index is bilingual; the documents listed below are working records written in Polish.

# `verification/` — source verification records (October 2026)

Each file records how a price, discount or data source was checked against the original publisher (operator website,
official price-list PDF, legal act), on which date, and what could **not** be confirmed. They are dated records, not
living documentation: the verified values live in `data/`, each with a `source_url` and a verification date.

Project rule: a price or discount is never guessed. Anything not confirmed at the source is stored with
`price_verified: false` and shown in the UI as an estimate or "unconfirmed". Figures that came from an external AI
assistant are not trusted until checked against a primary source (see the "Data from external AI" section of [`CONTRIBUTING.md`](../CONTRIBUTING.md)).

| File (Polish) | Date | What it contains |
|---|---|---|
| [`zestawienie-atrakcje-karty-2026-10-10.md`](zestawienie-atrakcje-karty-2026-10-10.md) | 2026-10-10 | Summary of the verification of attractions and city cards. |
| [`ceny-ulgowe-6-miast-2026-10-11.md`](ceny-ulgowe-6-miast-2026-10-11.md) | 2026-10-11 | Reduced prices (child, pupil/student, senior, family) for 61 attractions in Warsaw, Hamburg, Munich, Cologne, Wrocław and Poznań, each with source URL and date. |
| [`weryfikacja-cen-przegladarka-2026-10-11.md`](weryfikacja-cen-przegladarka-2026-10-11.md) | 2026-10-11 | Prices read in a browser from operator websites; missing publication means `price_verified: false`. |
| [`ceny-niezweryfikowane-wyniki-2026-10-11.md`](ceny-niezweryfikowane-wyniki-2026-10-11.md) | 2026-10-11 | Follow-up on previously unverified prices, including PKP Intercity Poland–Germany confirmed from the official PDF. |
| [`spi-cennik-weryfikacja-2026-10-11.md`](spi-cennik-weryfikacja-2026-10-11.md) | 2026-10-11 | Check of the PKP Intercity "Super Promo International" Poland–Germany price list (valid from 2026-08-19). |
| [`audyt-pr52-weryfikacja-2026-10-11.md`](audyt-pr52-weryfikacja-2026-10-11.md) | 2026-10-11 | Independent re-check of an audit report on a pull request. |
| [`zestawienie-dla-si-2026-10-11.md`](zestawienie-dla-si-2026-10-11.md) | 2026-10-11 | Consolidated summary of what is verified in code and data at that date, for an AI reviewer. |
| [`instrukcje-oficjalne-drogi-dostepu-2026-10-11.md`](instrukcje-oficjalne-drogi-dostepu-2026-10-11.md) | 2026-10-11 | Official ways to obtain price data and API access (accounts and messages are made by the owner, never automatically). |
| [`dociagniecie-atrakcji-2026-10-12.md`](dociagniecie-atrakcji-2026-10-12.md) | 2026-10-12 | Additional attraction prices read from operator websites. |
| [`taryfy-lokalne-weryfikacja-2026-10-12.md`](taryfy-lokalne-weryfikacja-2026-10-12.md) | 2026-10-12 | Local rail fares (SKM Tri-City, SKM Warsaw, ŁKA Łódź): figures from an external AI, not independently verified, stored as estimates. |
| [`taryfy-skm-rb-weryfikacja-2026-10-12.md`](taryfy-skm-rb-weryfikacja-2026-10-12.md) | 2026-10-12 | Independent check of SKM and regional-rail fares; only confirmed values were implemented. |
| [`koleje-malopolskie-weryfikacja-2026-10-12.md`](koleje-malopolskie-weryfikacja-2026-10-12.md) | 2026-10-12 | Koleje Małopolskie tariff table: sources and status; unverified figures stored as estimates. |

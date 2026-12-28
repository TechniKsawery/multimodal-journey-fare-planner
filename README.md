# Multimodal Fare Planner

🇬🇧 English · 🇵🇱 [Polski](README.pl.md) · 🇩🇪 [Deutsch](README.de.md)

> ▶️ **[Open the live demo](https://techniksawery.github.io/multimodal-journey-fare-planner/)** (beta web app, runs in the browser)

![Search results for Warsaw to Berlin](docs/demo.png)

**A portfolio project for searching multimodal journeys between Poland and Germany and estimating their real-world cost.**

The application combines public timetable data, walking routes, rail and local-transit fares, passenger profiles, discounts, city cards, attractions, buses and optional flights. Instead of returning only a route, it explains the estimated total and the assumptions behind it.

> **Portfolio prototype — not a commercial booking service.** Prices are estimates, not offers. Always verify the final fare with the carrier before buying.

## What this project demonstrates

- Python application design with a FastAPI backend and Streamlit interface
- Multimodal routing through the open-source [MOTIS](https://github.com/motis-project/motis) engine
- GTFS and OpenStreetMap data ingestion, validation and refresh tooling
- Fare modelling for rail, regional transit, city tickets, discounts and passenger profiles
- Separation of routing, pricing, data sources and presentation layers
- Reproducible Docker-based local infrastructure
- Automated tests and end-to-end verification

## Current coverage

| Area | Included | Important limitation |
|---|---|---|
| Geography | Poland and Germany | Other countries are outside the current data and fare scope |
| Transport | Rail, selected city transit, FlixBus and optional flights | Coverage depends on available feeds and APIs |
| Pricing | PKP Intercity, selected Polish and German fares, city tariffs, discounts and cards | Estimates can be incomplete or out of date |
| Passenger profiles | Adult, student, senior, child and selected BahnCard/PKP/VRR options | Multiple passengers and several cards are not modelled |
| Travel extras | Selected city cards and 93 attractions in 10 cities | Prices are indicative and not always independently verified |
| Booking | Route and price estimation only | Ticket purchase and payment are not implemented |

The default setup covers Polish rail, German long-distance/regional rail, Lublin and NRW. A production-like configuration additionally includes Warsaw, Hamburg, Munich and Cologne/Bonn. See [`DATA_SOURCES.md`](DATA_SOURCES.md) for the feeds, licences and freshness notes.

## Architecture

```text
Streamlit UI / CLI
        ↓
FastAPI service
        ↓
Routing + itinerary normalisation
        ↓
MOTIS + GTFS + OpenStreetMap
        ↓
Fare calculators + discounts + city cards
```

Repository map:

- `routing/` — MOTIS client, itinerary processing and pricing orchestration
- `fares/` — fare calculators, discounts and source-backed data
- `attractions/` and `places/` — attractions, city cards and place selection
- `api/` — FastAPI application
- `app.py` — Streamlit user interface
- `motis/` — engine configuration and deployment notes
- `scripts/` — data download, validation, refresh and reproducibility tooling
- `tests/` — unit, integration and API tests

## Quick start

### Requirements

Python 3.11+, Docker Desktop, git, and at least 40 GB of free disk space. The full import needs approximately 10 GB of RAM available to Docker/WSL2.

```bash
git clone https://github.com/TechniKsawery/multimodal-journey-fare-planner.git
cd multimodal-journey-fare-planner
python -m venv .venv
```

Activate the environment and install dependencies:

```bash
# Linux/macOS
source .venv/bin/activate

# Windows PowerShell
.venv\Scripts\Activate.ps1

pip install -r requirements.txt -r requirements-dev.txt
```

Download current GTFS and OSM data, build the MOTIS index and start the services:

```bash
python scripts/fetch_data.py
bash scripts/merge_osm.sh
bash scripts/run_motis.sh import
bash scripts/run_motis.sh server
```

In separate terminals:

```bash
uvicorn api.main:app --reload
python -m streamlit run app.py
```

The UI is available at `http://localhost:8501`, the API at `http://localhost:8000`, and MOTIS at `http://localhost:8080`.

For Windows, use the PowerShell equivalents in `scripts/`. For the larger Poland-plus-cities configuration, see `docker-compose.pl-cities.yml` and the detailed refresh notes in `scripts/README-refresh.md`.

### Optional flight prices

Copy `.env.example` to `.env` and set `TRAVELPAYOUTS_TOKEN`. Without a token, all non-flight functionality remains available and flight variants are omitted.

### Tests

```bash
pytest -q
```

The test suite does not require Docker or an API token; tests that need a running MOTIS instance skip themselves.

## Data freshness and reproducibility

GTFS and OSM files are downloaded locally and are intentionally not committed. Feeds expire, so refresh them before using the application:

```bash
python scripts/check_gtfs_freshness.py
```

Fare records include `zrodlo_url`, `data_weryfikacji` and `price_verified`. A value of `price_verified: false` means that the fare was not confirmed at the primary source. The repository currently contains no carrier price-list PDFs, feed copies, OSM extracts or Docker-built MOTIS index.

An end-to-end clean-machine verification was completed on 2026-11-12 on Windows/Python 3.13, including tests, data validation, OSM merging, MOTIS import, API queries and Streamlit search. The exact data snapshot is not permanent; current feeds must be downloaded again.

## Repository layout (work in progress)

| Path | Purpose |
|---|---|
| `data/` | curated JSON tables + JSON Schemas ([CC BY 4.0](data/LICENSE)) |
| `web/` | PWA (Preact + Vite + TypeScript); `transitous-proto.html` is the routing prototype |
| `mobile/` | Android shell (Capacitor) around the same bundle |
| `fares/`, `routing/`, `flights/`, `attractions/`, `places/`, `i18n/`, `api/`, `app.py` | Python reference implementation (to be ported to TypeScript, then kept as a test oracle) |

The migration plan (free PWA + APK, routing via the public Transitous API) is tracked in the pull requests.

## Project status

_Last README update: 2026-12-18._

**Where we stopped.** The routing/pricing core has been ported from Python to TypeScript (`core/`), and the beta web app (`web/`, a PWA in six languages) searches journeys live through the public [Transitous](https://transitous.org/) API and prices them from `core/` using the curated tables in `data/`. A beta build is published at <https://techniksawery.github.io/multimodal-journey-fare-planner/>. The Python implementation is kept as a reference and test oracle. Recent additions: comparing the same trip through other transfer hubs (on demand), walking sections in route details, a 37% PKP discount for Karta Polaka holders, warnings where a price assumes an age-based discount, an indicative flight panel (Warsaw–Düsseldorf/Dortmund; route and duration only, no prices) and city completion for Berlin, Kraków and Warsaw (tariffs, attractions, city cards). Still open: the Android build is an unsigned Capacitor shell (no store release), live behaviour against Transitous from a browser/Capacitor is verified manually, flights have no prices at all in the web app, and the known fare gaps are listed in [`core/PRICING_GAPS.md`](core/PRICING_GAPS.md).

**Data dates.**

- Timetables: the web app does not ship feeds; it queries Transitous live. For the local Python/MOTIS pipeline, GTFS/OSM are downloaded on demand and not committed (see [`DATA_SOURCES.md`](DATA_SOURCES.md)); the last clean-machine run was 2026-11-12.
- Fare tables (`data/fares/*.json`) carry per-record `data_weryfikacji` / `price_verified` / `zrodlo_url`. Latest verification dates per group (from the repository data, 2026-12-18):

| Group | Latest recorded date |
|---|---|
| Deutschlandticket, Trilex, VBB (Anschlusstarif PL, Brandenburg cities), VVO | 2026-11-20 |
| PKP Intercity, VBB regional bands, KD Dresden promotion | 2026-11-21 |
| ZTM Lublin | 2026-11-03 (price_verified: true) |
| BVG (tariff from 1 Jan 2027), ZTM Warszawa | 2026-12-18 |
| MPK Kraków, ZTM Poznań, Koleje Małopolskie, Koleje Mazowieckie, ŁKA, VRR | 2026-10-12 to 2026-10-15 |
| HVV, MVV, VRS, MPK Wrocław | 2026-10-07 to 2026-10-11 |
| DB Flexpreis, BahnCard, FlixBus, PKP SPI PL–DE, PolRegio, SKM Trójmiasto, ZVON and others | no verification date recorded: treat as estimates (for Flexpreis only the 150–300 km bands were cross-checked, on 2026-12-04 and 2026-12-18, from a handful of samples; shorter bands have no public source) |

A recorded date means the number was checked against a cited source on that day, not that it is still current; most dynamic fares (Sparpreis, FlixBus, some IC) are estimates by nature.

## Attribution

- Journey data: [Transitous](https://transitous.org/) (public routing API; its sources are listed at <https://transitous.org/sources/>).
- Map and place data: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
- Timetable licences per feed: see [`DATA_SOURCES.md`](DATA_SOURCES.md). The same notice is shown in the app footer.

## Use of AI

AI tools (Anthropic's Claude and Google's Gemini) were used openly and substantially for code, tests, translations and research. The German, Spanish, French and Dutch UI translations were machine-written and are **not yet reviewed by native speakers**; corrections are welcome. AI-produced research and prices are treated as unverified until checked against a primary source.

## Legal and licensing notes

- This is an independent project and is not affiliated with PKP Intercity, Deutsche Bahn, FlixBus, VRR, HVV, MVV, VRS, ZTM or any attraction operator.
- Prices, discounts and timetables are estimates and may be wrong or outdated. This software does not sell or reserve tickets.
- OpenStreetMap data requires attribution under the [ODbL](https://www.openstreetmap.org/copyright). GTFS providers retain their own licences; see [`DATA_SOURCES.md`](DATA_SOURCES.md).
- The source code and documentation are licensed under the [Apache License 2.0](LICENSE). The project's own curated data tables (`data/`: fares, discounts, attractions, city cards, place aliases) are licensed under [CC BY 4.0](data/LICENSE); attribute "Multimodal Fare Planner, TechniKsawery" and the cited primary sources. Third-party feeds and sources keep their own terms. See [`NOTICE`](NOTICE) and [`DATA_SOURCES.md`](DATA_SOURCES.md).
- **Non-commercial project declaration.** This is a free, non-commercial, open-source portfolio project: no ads, no paid tiers, no affiliate links. (The optional `TRAVELPAYOUTS_TOKEN` for the Python flight module comes from the Travelpayouts partner programme, but the code only reads its price API and generates no affiliate links or partner markers.) This is a statement of the project's intent and a condition of using the public [Transitous](https://transitous.org/api/) routing API, **not** a restriction in the code licence. Anyone who forks the code for commercial use must not rely on Transitous and must arrange their own routing data and licences (see [`DATA_SOURCES.md`](DATA_SOURCES.md)).
- Optional unofficial carrier interfaces are disabled by default and should be used only for personal testing where permitted.
- Code, tests, translations and part of the research were created with substantial assistance from AI tools. AI-generated research was treated as unverified until checked against primary sources.

For security matters, see [`SECURITY.md`](SECURITY.md).

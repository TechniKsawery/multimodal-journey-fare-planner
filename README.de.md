# Multimodal Fare Planner

🇬🇧 [English](README.md) · 🇵🇱 [Polski](README.pl.md) · 🇩🇪 Deutsch

> ▶️ **[Live-Demo öffnen](https://techniksawery.github.io/multimodal-journey-fare-planner/)** (Beta der Web-App, läuft im Browser, auch auf Deutsch)

![Suchergebnisse für Warschau – Berlin](docs/demo.png)

**Ein Portfolio-Projekt zur Suche multimodaler Reisen zwischen Polen und Deutschland und zur Schätzung ihrer tatsächlichen Kosten.**

Die Anwendung verbindet öffentliche Fahrplandaten, Fußwege, Bahn- und Nahverkehrstarife, Fahrgastprofile, Ermäßigungen, City Cards, Sehenswürdigkeiten, Fernbusse und optionale Flüge. Sie liefert nicht nur eine Route, sondern erklärt auch den geschätzten Gesamtpreis und die Annahmen dahinter.

> **Portfolio-Prototyp, kein kommerzieller Buchungsdienst.** Preise sind Schätzungen, keine Angebote. Vor dem Kauf immer den Endpreis beim Verkehrsunternehmen prüfen.

## Was das Projekt zeigt

- Aufbau einer Python-Anwendung mit FastAPI-Backend und Streamlit-Oberfläche
- multimodales Routing mit der Open-Source-Engine [MOTIS](https://github.com/motis-project/motis)
- Werkzeuge zum Laden, Prüfen und Aktualisieren von GTFS- und OpenStreetMap-Daten
- Tarifmodelle für Bahn, Regional- und Stadtverkehr, Ermäßigungen und Fahrgastprofile
- Trennung von Routing, Preisberechnung, Datenquellen und Darstellung
- reproduzierbare lokale Infrastruktur auf Docker-Basis
- automatisierte Tests und End-to-End-Prüfung

## Aktuelle Abdeckung

| Bereich | Enthalten | Wichtige Einschränkung |
|---|---|---|
| Gebiet | Polen und Deutschland | Andere Länder sind in Daten und Tarifen nicht enthalten |
| Verkehrsmittel | Bahn, ausgewählter Stadtverkehr, FlixBus und optionale Flüge | Die Abdeckung hängt von verfügbaren Feeds und APIs ab |
| Preise | PKP Intercity, ausgewählte polnische und deutsche Tarife, Stadttarife, Ermäßigungen und Karten | Schätzungen können unvollständig oder veraltet sein |
| Fahrgastprofile | Erwachsene, Studierende, Senioren, Kinder und ausgewählte Optionen von BahnCard, PKP und VRR | Mehrere Fahrgäste und mehrere Karten werden nicht abgebildet |
| Reiseextras | Ausgewählte City Cards und 93 Sehenswürdigkeiten in 10 Städten | Preise sind Richtwerte und nicht immer unabhängig geprüft |
| Buchung | Nur Routen- und Preisschätzung | Ticketkauf und Zahlung sind nicht umgesetzt |

Die Standardkonfiguration umfasst den polnischen Bahnverkehr, den deutschen Fern- und Regionalverkehr, Lublin und NRW. Eine produktionsnahe Konfiguration enthält zusätzlich Warschau, Hamburg, München und Köln/Bonn. Feeds, Lizenzen und Hinweise zur Aktualität stehen in [`DATA_SOURCES.md`](DATA_SOURCES.md) (auf Englisch).

## Architektur

```text
Streamlit-Oberfläche / CLI
        ↓
FastAPI-Dienst
        ↓
Routing + Vereinheitlichung der Verbindungen
        ↓
MOTIS + GTFS + OpenStreetMap
        ↓
Tarifrechner + Ermäßigungen + City Cards
```

Wichtige Verzeichnisse:

- `routing/`: MOTIS-Client, Verarbeitung der Verbindungen und Steuerung der Preisberechnung
- `fares/`: Tarifrechner, Ermäßigungen und Daten mit Quellenangabe
- `attractions/` und `places/`: Sehenswürdigkeiten, City Cards und Ortsauswahl
- `api/`: FastAPI-Anwendung
- `app.py`: Streamlit-Oberfläche
- `motis/`: Konfiguration der Engine und Hinweise zum Betrieb
- `scripts/`: Laden, Prüfen, Aktualisieren und Reproduzieren der Daten
- `tests/`: Unit-, Integrations- und API-Tests

## Schnellstart

### Voraussetzungen

Python 3.11 oder neuer, Docker Desktop, git und mindestens 40 GB freier Speicherplatz. Der vollständige Import benötigt etwa 10 GB RAM für Docker/WSL2.

```bash
git clone https://github.com/TechniKsawery/multimodal-journey-fare-planner.git
cd multimodal-journey-fare-planner
python -m venv .venv
```

Umgebung aktivieren und Abhängigkeiten installieren:

```bash
# Linux/macOS
source .venv/bin/activate

# Windows PowerShell
.venv\Scripts\Activate.ps1

pip install -r requirements.txt -r requirements-dev.txt
```

Aktuelle GTFS- und OSM-Daten laden, den MOTIS-Index erstellen und die Dienste starten:

```bash
python scripts/fetch_data.py
bash scripts/merge_osm.sh
bash scripts/run_motis.sh import
bash scripts/run_motis.sh server
```

In getrennten Terminals:

```bash
uvicorn api.main:app --reload
python -m streamlit run app.py
```

Die Oberfläche läuft unter `http://localhost:8501`, die API unter `http://localhost:8000` und MOTIS unter `http://localhost:8080`.

Für Windows gibt es PowerShell-Varianten in `scripts/`. Die größere Konfiguration mit Polen und weiteren Städten beschreiben `docker-compose.pl-cities.yml` und die Hinweise in `scripts/README-refresh.md`.

### Optionale Flugpreise

`.env.example` nach `.env` kopieren und `TRAVELPAYOUTS_TOKEN` setzen. Ohne Token funktioniert alles außer den Flügen, die dann entfallen.

### Tests

```bash
pytest -q
```

Die Tests benötigen weder Docker noch ein API-Token. Tests, die eine laufende MOTIS-Instanz brauchen, werden automatisch übersprungen.

## Aktualität und Reproduzierbarkeit der Daten

GTFS- und OSM-Dateien werden lokal geladen und bewusst nicht ins Repository aufgenommen. Feeds laufen ab und sollten vor der Nutzung aktualisiert werden:

```bash
python scripts/check_gtfs_freshness.py
```

Tarifeinträge enthalten `zrodlo_url` (Quelle), `data_weryfikacji` (Prüfdatum) und `price_verified`. `price_verified: false` bedeutet, dass der Preis nicht an der Primärquelle bestätigt wurde. Das Repository enthält keine Preislisten-PDFs der Verkehrsunternehmen, keine Kopien von Feeds, keine OSM-Auszüge und keinen fertigen MOTIS-Index.

Eine vollständige Prüfung auf einem frischen System wurde am 12.11.2026 unter Windows mit Python 3.13 abgeschlossen: Tests, Datenprüfung, Zusammenführung der OSM-Daten, MOTIS-Import, API-Abfragen und Suche in Streamlit. Der genaue Datenstand ist nicht dauerhaft verfügbar, aktuelle Feeds müssen neu geladen werden.

## Aufbau des Repositorys (in Arbeit)

| Pfad | Zweck |
|---|---|
| `data/` | gepflegte JSON-Tabellen und JSON-Schemas ([CC BY 4.0](data/LICENSE)) |
| `web/` | PWA (Preact, Vite, TypeScript); `transitous-proto.html` ist der Routing-Prototyp |
| `mobile/` | Android-Hülle (Capacitor) um dasselbe Paket |
| `fares/`, `routing/`, `flights/`, `attractions/`, `places/`, `i18n/`, `api/`, `app.py` | Python-Referenzimplementierung (wird nach TypeScript übertragen und dient danach als Vergleichsmaßstab für Tests) |

Der Umstiegsplan (kostenlose PWA und APK, Routing über die öffentliche Transitous-API) ist in den Pull Requests dokumentiert.

## Projektstand

_Stand der Angaben: 18.12.2026._

**Wo das Projekt steht.** Der Kern für Routing und Preise wurde von Python nach TypeScript übertragen (`core/`). Die Beta der Web-App (`web/`, eine PWA in sechs Sprachen) sucht Verbindungen live über die öffentliche API von [Transitous](https://transitous.org/) und berechnet die Preise in `core/` mit den Tabellen aus `data/`. Eine Beta ist unter <https://techniksawery.github.io/multimodal-journey-fare-planner/> veröffentlicht. Die Python-Version bleibt als Referenz und Vergleichsmaßstab für Tests erhalten.

Zuletzt ergänzt:

- Vergleich derselben Reise über andere Umsteigeknoten (auf Wunsch)
- Fußwege in den Routendetails
- 37 % PKP-Ermäßigung für Inhaber der Karta Polaka
- Warnungen, wenn ein Preis eine altersabhängige Ermäßigung voraussetzt
- Flugübersicht zur Orientierung (Warschau–Düsseldorf/Dortmund; nur Strecke und Dauer, keine Preise)
- vervollständigte Daten für Berlin, Krakau und Warschau (Tarife, Sehenswürdigkeiten, City Cards)

Noch offen:

- Der Android-Build ist eine unsignierte Capacitor-Hülle ohne Veröffentlichung im Store.
- Das Live-Verhalten mit Transitous in Browser und Capacitor wird von Hand geprüft.
- Flüge haben in der Web-App keine Preise.
- Bekannte Tariflücken stehen in [`core/PRICING_GAPS.md`](core/PRICING_GAPS.md).

**Datenstände.**

- Fahrpläne: Die Web-App enthält keine Feeds, sie fragt Transitous live ab. Für die lokale Python/MOTIS-Version werden GTFS und OSM bei Bedarf geladen (siehe [`DATA_SOURCES.md`](DATA_SOURCES.md)); der letzte Lauf auf einem frischen System war am 12.11.2026.
- Tariftabellen (`data/fares/*.json`) enthalten pro Eintrag `data_weryfikacji`, `price_verified` und `zrodlo_url`. Letzte Prüfdaten je Gruppe (aus den Daten im Repository, 18.12.2026):

| Gruppe | Letztes erfasstes Datum |
|---|---|
| Deutschlandticket, Trilex, VBB (Anschlusstarif PL, Städte in Brandenburg), VVO | 20.11.2026 |
| PKP Intercity, regionale Preisstufen des VBB, KD-Aktion Dresden | 21.11.2026 |
| ZTM Lublin | 03.11.2026 (price_verified: true) |
| BVG (Tarif ab 1. Januar 2027), ZTM Warszawa | 18.12.2026 |
| MPK Kraków, ZTM Poznań, Koleje Małopolskie, Koleje Mazowieckie, ŁKA, VRR | 12.10.2026 bis 15.10.2026 |
| HVV, MVV, VRS, MPK Wrocław | 07.10.2026 bis 11.10.2026 |
| DB Flexpreis, BahnCard, FlixBus, PKP SPI PL–DE, PolRegio, SKM Trójmiasto, ZVON und andere | kein Prüfdatum erfasst, als Schätzung behandeln (beim Flexpreis wurden nur die Stufen von 150 bis 300 km am 04.12.2026 und 18.12.2026 anhand weniger Stichproben verglichen; für kürzere Stufen gibt es keine öffentliche Quelle) |

Ein erfasstes Datum bedeutet, dass der Wert an diesem Tag mit einer genannten Quelle verglichen wurde, nicht, dass er noch gilt. Die meisten dynamischen Preise (Sparpreis, FlixBus, teilweise IC) sind naturgemäß Schätzungen.

## Quellenangaben

- Verbindungsdaten: [Transitous](https://transitous.org/) (öffentliche Routing-API; deren Quellen stehen unter <https://transitous.org/sources/>).
- Karten- und Ortsdaten: © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright), ODbL.
- Fahrplanlizenzen je Feed: siehe [`DATA_SOURCES.md`](DATA_SOURCES.md). Derselbe Hinweis steht in der Fußzeile der App.

## Einsatz von KI

KI-Werkzeuge (Claude von Anthropic und Gemini von Google) wurden offen und in großem Umfang für Code, Tests, Übersetzungen und Recherche genutzt. Die deutsche, spanische, französische und niederländische Übersetzung der Oberfläche ist maschinell erstellt und **noch nicht von Muttersprachlern geprüft**; Korrekturen sind willkommen. Mit KI recherchierte Angaben und Preise gelten als ungeprüft, bis sie mit einer Primärquelle verglichen wurden.

## Rechtliche Hinweise und Lizenzen

Maßgeblich ist die [englische Fassung](README.md#legal-and-licensing-notes).

- Unabhängiges Projekt ohne Verbindung zu PKP Intercity, Deutsche Bahn, FlixBus, VRR, HVV, MVV, VRS, ZTM oder Betreibern von Sehenswürdigkeiten.
- Preise, Ermäßigungen und Fahrpläne sind Schätzungen und können falsch oder veraltet sein. Die Software verkauft und reserviert keine Tickets.
- OpenStreetMap-Daten erfordern eine Quellenangabe nach der [ODbL](https://www.openstreetmap.org/copyright). GTFS-Anbieter behalten ihre eigenen Lizenzen; siehe [`DATA_SOURCES.md`](DATA_SOURCES.md).
- Quellcode und Dokumentation stehen unter der [Apache License 2.0](LICENSE). Die eigenen Datentabellen des Projekts (`data/`: Tarife, Ermäßigungen, Sehenswürdigkeiten, City Cards, Ortsnamen) stehen unter [CC BY 4.0](data/LICENSE); anzugeben sind „Multimodal Fare Planner, TechniKsawery“ und die genannten Primärquellen. Für fremde Feeds und Quellen gelten deren Bedingungen. Siehe [`NOTICE`](NOTICE) und [`DATA_SOURCES.md`](DATA_SOURCES.md).
- **Erklärung zum nicht kommerziellen Charakter.** Dies ist ein kostenloses, nicht kommerzielles Open-Source-Portfolio-Projekt ohne Werbung, Bezahlstufen und Affiliate-Links. (Das optionale `TRAVELPAYOUTS_TOKEN` für das Python-Flugmodul stammt aus dem Partnerprogramm von Travelpayouts; der Code liest aber nur dessen Preis-API und erzeugt keine Affiliate-Links oder Partnerkennungen.) Das beschreibt die Absicht des Projekts und ist Bedingung für die Nutzung der öffentlichen [Transitous](https://transitous.org/api/)-API, **keine** Einschränkung der Code-Lizenz. Wer den Code kommerziell weiterverwendet, darf sich nicht auf Transitous stützen und muss eigene Routing-Daten und Lizenzen beschaffen (siehe [`DATA_SOURCES.md`](DATA_SOURCES.md)).
- Optionale inoffizielle Schnittstellen von Verkehrsunternehmen sind standardmäßig deaktiviert und nur für persönliche Tests gedacht, soweit erlaubt.

Zu Sicherheitsfragen siehe [`SECURITY.md`](SECURITY.md) (auf Englisch).

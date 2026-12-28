# Multimodal Fare Planner

🇬🇧 [English](README.md) · 🇵🇱 Polski · 🇩🇪 [Deutsch](README.de.md)

> ▶️ **[Otwórz demo na żywo](https://techniksawery.github.io/multimodal-journey-fare-planner/)** (beta aplikacji webowej, działa w przeglądarce)

![Wyniki wyszukiwania Warszawa – Berlin](docs/demo.png)

**Projekt portfolio do wyszukiwania multimodalnych podróży między Polską a Niemcami i szacowania ich rzeczywistego kosztu.**

Aplikacja łączy publiczne dane rozkładowe, trasy piesze, taryfy kolejowe i miejskie, profile pasażerów, ulgi, karty miejskie, atrakcje, autobusy oraz opcjonalne loty. Zamiast zwracać wyłącznie trasę, pokazuje szacowany koszt i założenia użyte do jego obliczenia.

> **Prototyp portfolio — nie jest komercyjnym serwisem rezerwacyjnym.** Ceny są szacunkami, a nie ofertami. Przed zakupem zawsze sprawdź końcową cenę u przewoźnika.

## Co pokazuje projekt

- projektowanie aplikacji Python z backendem FastAPI i interfejsem Streamlit
- routing multimodalny z użyciem open-source'owego silnika [MOTIS](https://github.com/motis-project/motis)
- pobieranie, walidacja i odświeżanie danych GTFS oraz OpenStreetMap
- modelowanie taryf kolejowych, komunikacji regionalnej i miejskiej, ulg oraz profili pasażerów
- rozdzielenie routingu, wyceny, źródeł danych i warstwy prezentacji
- powtarzalna infrastruktura lokalna oparta na Dockerze
- testy automatyczne i weryfikacja end-to-end

## Aktualny zakres

| Obszar | Uwzględniono | Istotne ograniczenie |
|---|---|---|
| Geografia | Polska i Niemcy | Inne kraje nie mają obecnie danych rozkładowych ani taryf |
| Transport | Kolej, wybrana komunikacja miejska, FlixBus i opcjonalne loty | Zakres zależy od dostępnych feedów i API |
| Ceny | PKP Intercity, wybrane taryfy polskie i niemieckie, taryfy miejskie, ulgi i karty | Szacunki mogą być niepełne lub nieaktualne |
| Profile pasażerów | Dorosły, student, senior, dziecko oraz wybrane opcje BahnCard/PKP/VRR | Wielu pasażerów i część kart nie jest modelowana |
| Dodatki | Wybrane karty miejskie i 93 atrakcje w 10 miastach | Ceny są orientacyjne i nie zawsze niezależnie zweryfikowane |
| Rezerwacja | Wyszukiwanie trasy i szacowanie ceny | Zakup i płatność nie są zaimplementowane |

Konfiguracja domyślna obejmuje polską kolej, niemiecką kolej dalekobieżną i regionalną, Lublin oraz NRW. Wariant zbliżony do produkcyjnego dodaje Warszawę, Hamburg, Monachium i Kolonię/Bonn. Lista feedów, licencji i informacji o aktualności znajduje się w [`DATA_SOURCES.md`](DATA_SOURCES.md).

## Architektura

```text
Interfejs Streamlit / CLI
          ↓
Serwis FastAPI
          ↓
Routing i normalizacja połączeń
          ↓
MOTIS + GTFS + OpenStreetMap
          ↓
Kalkulatory taryf + ulgi + karty miejskie
```

Mapa repozytorium:

- `routing/` — klient MOTIS, przetwarzanie połączeń i orkiestracja wyceny
- `fares/` — kalkulatory taryf, ulgi i dane ze źródłami
- `attractions/` i `places/` — atrakcje, karty miejskie i wybór miejsc
- `api/` — aplikacja FastAPI
- `app.py` — interfejs Streamlit
- `motis/` — konfiguracja silnika i notatki wdrożeniowe
- `scripts/` — pobieranie danych, walidacja, odświeżanie i narzędzia powtarzalności
- `tests/` — testy jednostkowe, integracyjne i API

## Szybki start

### Wymagania

Python 3.11+, Docker Desktop, git oraz co najmniej 40 GB wolnego miejsca. Pełny import wymaga około 10 GB pamięci dostępnej dla Dockera/WSL2.

```bash
git clone https://github.com/TechniKsawery/multimodal-journey-fare-planner.git
cd multimodal-journey-fare-planner
python -m venv .venv
```

Aktywuj środowisko i zainstaluj zależności:

```bash
# Linux/macOS
source .venv/bin/activate

# Windows PowerShell
.venv\Scripts\Activate.ps1

pip install -r requirements.txt -r requirements-dev.txt
```

Pobierz aktualne dane GTFS i OSM, zbuduj indeks MOTIS i uruchom usługi:

```bash
python scripts/fetch_data.py
bash scripts/merge_osm.sh
bash scripts/run_motis.sh import
bash scripts/run_motis.sh server
```

W osobnych terminalach:

```bash
uvicorn api.main:app --reload
python -m streamlit run app.py
```

Interfejs jest dostępny pod `http://localhost:8501`, API pod `http://localhost:8000`, a MOTIS pod `http://localhost:8080`.

Na Windows użyj odpowiedników PowerShell z katalogu `scripts/`. Dla większej konfiguracji Polska + miasta zobacz `docker-compose.pl-cities.yml` oraz szczegółową instrukcję odświeżania w `scripts/README-refresh.md`.

### Opcjonalne ceny lotów

Skopiuj `.env.example` do `.env` i ustaw `TRAVELPAYOUTS_TOKEN`. Bez tokena pozostałe funkcje działają, a warianty z lotami są pomijane.

### Testy

```bash
pytest -q
```

Testy nie wymagają Dockera ani tokena API; testy wymagające uruchomionego MOTIS-a pomijają się automatycznie.

## Aktualność danych i powtarzalność

Pliki GTFS i OSM są pobierane lokalnie i celowo nie są commitowane. Feedy wygasają, dlatego przed użyciem aplikacji odśwież dane:

```bash
python scripts/check_gtfs_freshness.py
```

Rekordy taryf zawierają `zrodlo_url`, `data_weryfikacji` i `price_verified`. Wartość `price_verified: false` oznacza, że taryfa nie została potwierdzona w źródle pierwotnym. Repozytorium nie zawiera PDF-ów cenników przewoźników, kopii feedów, wycinków OSM ani zbudowanego indeksu MOTIS.

Weryfikacja end-to-end na czystej maszynie została wykonana 2026-11-12 na Windows/Python 3.13 i obejmowała testy, walidację danych, scalenie OSM, import MOTIS, zapytania API oraz wyszukiwanie w Streamlit. Konkretna migawka danych nie jest trwała — aktualne feedy trzeba pobierać ponownie.

## Stan projektu

_Ostatnia aktualizacja README: 2026-12-18._

**Gdzie się zatrzymaliśmy.** Rdzeń routingu i wyceny został przeniesiony z Pythona do TypeScriptu (`core/`), a wersja beta aplikacji (`web/`, PWA w sześciu językach) wyszukuje połączenia na żywo przez publiczne API [Transitous](https://transitous.org/) i wycenia je z `core/` na podstawie tabel w `data/`. Beta jest dostępna pod adresem <https://techniksawery.github.io/multimodal-journey-fare-planner/>. Implementacja w Pythonie zostaje jako wzorzec i wyrocznia testowa. Ostatnio doszło: porównanie tej samej podróży przez inne węzły przesiadkowe (na żądanie), odcinki piesze w szczegółach trasy, ulga 37% PKP dla posiadaczy Karty Polaka, ostrzeżenia tam, gdzie cena zakłada ulgę z wieku, orientacyjny panel lotów (Warszawa–Düsseldorf/Dortmund; tylko trasa i czas, bez cen) oraz domknięcie miast Berlin, Kraków i Warszawa (taryfy, atrakcje, karty miejskie). Jeszcze otwarte: wersja na Androida to niepodpisana powłoka Capacitor (bez wydania w sklepie), działanie na żywo z Transitous w przeglądarce i Capacitorze jest sprawdzane ręcznie, loty w aplikacji webowej nie mają żadnych cen, a znane luki cenowe opisuje [`core/PRICING_GAPS.pl.md`](core/PRICING_GAPS.pl.md).

**Daty danych.**

- Rozkłady: aplikacja webowa nie dostarcza feedów, tylko pyta Transitous na żywo. Lokalny pipeline Python/MOTIS pobiera GTFS/OSM na żądanie i ich nie commituje (patrz [`DATA_SOURCES.md`](DATA_SOURCES.md)); ostatni przebieg na czystej maszynie: 2026-11-12.
- Tabele taryf (`data/fares/*.json`) mają przy rekordach `data_weryfikacji` / `price_verified` / `zrodlo_url`. Najnowsze daty weryfikacji wg grup (z danych w repozytorium, 2026-12-18):

| Grupa | Najnowsza zapisana data |
|---|---|
| Deutschlandticket, Trilex, VBB (taryfa dojazdowa PL, miasta Brandenburgii), VVO | 2026-11-20 |
| PKP Intercity, pasma regionalne VBB, promocja KD Dresden | 2026-11-21 |
| ZTM Lublin | 2026-11-03 (price_verified: true) |
| BVG (taryfa od 1.01.2027), ZTM Warszawa | 2026-12-18 |
| MPK Kraków, ZTM Poznań, Koleje Małopolskie, Koleje Mazowieckie, ŁKA, VRR | 2026-10-12 do 2026-10-15 |
| HVV, MVV, VRS, MPK Wrocław | 2026-10-07 do 2026-10-11 |
| DB Flexpreis, BahnCard, FlixBus, PKP SPI PL–DE, PolRegio, SKM Trójmiasto, ZVON i inne | brak zapisanej daty weryfikacji: traktować jako szacunki (dla Flexpreis sprawdzono tylko pasma 150–300 km, 4.12 i 18.12, na kilku próbkach; krótsze pasma nie mają publicznego źródła) |

Zapisana data oznacza, że liczbę sprawdzono w podanym źródle tego dnia, a nie że nadal jest aktualna; ceny dynamiczne (Sparpreis, FlixBus, część IC) są z natury szacunkami.

## Atrybucja

- Dane o połączeniach: [Transitous](https://transitous.org/) (publiczne API routingu; lista źródeł: <https://transitous.org/sources/>).
- Dane map i miejsc: © [współtwórcy OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL.
- Licencje rozkładów dla poszczególnych feedów: [`DATA_SOURCES.md`](DATA_SOURCES.md). Ta sama informacja jest w stopce aplikacji.

## Użycie AI

Narzędzia AI (Claude firmy Anthropic i Gemini firmy Google) były używane jawnie i w dużym zakresie do kodu, testów, tłumaczeń i researchu. Tłumaczenia interfejsu na niemiecki, hiszpański, francuski i niderlandzki zrobiła maszyna i **nie zostały jeszcze sprawdzone przez native speakerów**; poprawki są mile widziane. Research i ceny pochodzące od AI traktujemy jako niezweryfikowane, dopóki nie sprawdzimy ich w źródle pierwotnym.

## Informacje prawne i licencje

- To niezależny projekt, niepowiązany z PKP Intercity, Deutsche Bahn, FlixBus, VRR, HVV, MVV, VRS, ZTM ani operatorami atrakcji.
- Ceny, ulgi i rozkłady są szacunkami i mogą być błędne lub nieaktualne. Oprogramowanie nie sprzedaje ani nie rezerwuje biletów.
- Dane OpenStreetMap wymagają atrybucji zgodnie z [ODbL](https://www.openstreetmap.org/copyright). Dostawcy GTFS zachowują własne licencje; szczegóły są w [`DATA_SOURCES.md`](DATA_SOURCES.md).
- Kod źródłowy i dokumentacja są objęte [licencją Apache 2.0](LICENSE). Własne, opracowane tabele danych projektu (`data/`: ceny, ulgi, atrakcje, karty miejskie, aliasy miejsc) są na licencji [CC BY 4.0](data/LICENSE); wymagane jest podanie „Multimodal Fare Planner, TechniKsawery” oraz wskazanych źródeł pierwotnych. Zewnętrzne feedy i źródła zachowują własne warunki. Zobacz [`NOTICE`](NOTICE) i [`DATA_SOURCES.md`](DATA_SOURCES.md).
- **Deklaracja niekomercyjności.** To darmowy, niekomercyjny projekt open-source do portfolio: bez reklam, płatnych planów i linków afiliacyjnych. (Opcjonalny `TRAVELPAYOUTS_TOKEN` dla modułu lotów w Pythonie pochodzi z programu partnerskiego Travelpayouts, ale kod czyta tylko jego API cen i nie generuje linków afiliacyjnych ani znaczników partnera.) Jest to deklaracja zamiaru projektu i warunek korzystania z publicznego API routingu [Transitous](https://transitous.org/api/), **a nie** ograniczenie w licencji kodu. Kto uruchomi komercyjny fork, nie może opierać się na Transitous i musi sam zapewnić dane routingowe oraz licencje (patrz [`DATA_SOURCES.md`](DATA_SOURCES.md)).
- Opcjonalne nieoficjalne interfejsy przewoźników są domyślnie wyłączone i należy ich używać wyłącznie do prywatnych testów, jeśli pozwalają na to regulaminy.
- Kod, testy, tłumaczenia i część researchu powstały przy znaczącym wsparciu narzędzi AI. Research wygenerowany przez AI uznawano za niezweryfikowany do czasu sprawdzenia w źródłach pierwotnych.

W sprawach bezpieczeństwa zobacz [`SECURITY.md`](SECURITY.md).

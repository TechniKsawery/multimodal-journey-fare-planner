English: [English version](PRICING_GAPS.md) | Polski

# Luki w wycenie odcinków (PL↔DE) — stan na 2026-11-20

Analiza: `core/test/pricing.coverage.test.ts` (tabela 42 odcinków typowych tras: Lublin–Gelsenkirchen, Lublin–Berlin,
Warszawa–Berlin, Kraków–Hamburg, Wrocław–Drezno). **Odcinki są syntetyczne** (nazwy agencji i tryby w formacie
Transitous/MOTIS 2, współrzędne prawdziwych dworców), bo `api.transitous.org` jest niedostępny z chmury; nie ma tu
nagranych odpowiedzi na żywo. Gdy ktoś zapisze prawdziwy JSON z `/plan`, trzeba go dodać jako fixture i porównać nazwy agencji.
Tabela nie jest źródłem cen — to opis tego, który moduł i z jakim statusem wycenia odcinek dziś.

## Naprawione (błąd detekcji, dane były)

- **`LONG_DISTANCE` (IC/EC w MOTIS 2) był traktowany jak autobus.** `"RAIL" in mode` go nie łapało, więc odcinek
  IC/EC/DB-IC tracił taryfę PKP/DB/międzynarodową i wpadał w „nieznany operator lokalny". Teraz jest koleją
  (`RAIL_MODE_NAMES` w `core/src/routing/motis.ts` i w oraclu `routing/motis_client.py`, testy po obu stronach).
  Uwaga: `web/src/search/adapt.ts` ma własny zbiór trybów i ten błąd już omija — ale jego własny adapter cen
  (`web/src/search/pricing.ts`) nie używa jeszcze `core/src/routing/pricing.ts` (PR #26), a ten pokrywa dużo więcej.

## Da się wycenić z danych, które mamy (core/pricing.ts), a UI tego jeszcze nie używa

PKP IC krajowe (pasma TLK/IC), PKP IC/DB PL–DE jednym ciągiem (`international_pl_de`, wraz z zakresem SPI),
regionalne i S-Bahn w NRW (eezy.nrw/VRR), taryfy miejskie (Berlin, Hamburg, Monachium, Kolonia, Lublin, Warszawa, Kraków,
Poznań, Wrocław), POLREGIO/KD/KŚ krajowo, KM/KMŁ/SKM/ŁKA, Zgorzelec–Görlitz, Zasieki–Forst.
Odcinki z `price_verified=false` (zapasowe PLN/km, ryczałt 4 zł) trzeba w UI traktować jak „niepotwierdzone"
i nie wliczać do sumy (`priceVerified` / `priceStatus` w `routing/model.ts`).

## Deutschlandticket i BahnCard 100 (profil: `deutschlandticket`, `bahncard: "100"`)

Posiadacz Deutschlandticket (BahnCard 100 ma je wliczone) płaci 0 EUR dopłaty za odcinki lokalne i regionalne w Niemczech
(RB/RE/S-Bahn/U-Bahn/tramwaj/autobus). Zakres wyłącznie z cytatów bahn.de w `data/fares/deutschlandticket.json::zakres_posiadacza`
(sprawdzono 2026-11-20). Nie obejmuje: ICE/IC/EC (DB Fernverkehr), FlixTrain/FlixBus, trybów MOTIS HIGHSPEED_RAIL/LONG_DISTANCE/NIGHT_RAIL/COACH,
gołego trybu `RAIL` (nie wiadomo, czy to Nahverkehr) ani przejazdów PL↔DE (źródło nie wspomina o Polsce). IRE uznajemy tylko przy BahnCard 100
(jej źródło go wymienia, strona Deutschlandticket nie). Pociągi turystyczne/zabytkowe są wyłączone w źródle, ale nie umiemy ich rozpoznać.
BahnCard 100 w pociągach DB Fernverkehr daje 0 EUR potwierdzone źródłem (cytat w tym samym pliku). Cena samego abonamentu: `cena_miesieczna`.

## Prawdziwe braki danych (bez zgadywania — co trzeba zweryfikować)

| Przewoźnik / relacja | Dziś | Źródło do zweryfikowania |
|---|---|---|
| DB Fernverkehr (ICE/IC) w DE | model Flexpreis (regresja), zawsze „szacunek" | ceny DB są dynamiczne, bahn.de blokuje boty; potrzebna decyzja: pokazywać „od–do" zamiast kwoty albo zostawić niepotwierdzone. Od 2026-12-04 pasmo 200–300 km skorygowane (97 → 82 EUR) wg 4 realnych cen z bahn.de; pozostałe pasma bez korekty, brak próbek |
| PKP IC EC/EIC/EIP krajowe | pasma TLK/IC jako szacunek | cennik PKP IC per relacja (intercity.pl) |
| PKP IC / DB Warszawa–Berlin i inne PL–DE | kategoria wg linii prostej, szacunek | oferty „Bilet międzynarodowy" / SPI PL–DE na intercity.pl i bahn.de, per relacja |
| DB Fernverkehr: pasmo 200–300 km = 97 EUR (np. Hamburg→Münster) | wartość z regresji 46 + 0,17 EUR/km (`data/fares/db_flexpreis.json`), zgodna z kodem, ale ponad jedyną próbką w tym paśmie (Berlin–Hamburg 285 km: 80–90 EUR). Wynik bety 2026-12-04: wygląda na zawyżony | nie zmieniano bez źródła; potrzebna próbka cen Flexpreis dla relacji 200–300 km (np. Hamburg–Münster, Hannover–Köln) z datą, albo decyzja o widełkach „od–do" |
| DB Regio, ODEG, metronom, trilex, Die Länderbahn poza NRW i obszarami miast | brak (0 EUR tylko dla posiadacza Deutschlandticket/BahnCard 100, patrz niżej) | taryfy landów: VBB (Berlin-Brandenburg), VVO/Sachsentarif, Niedersachsentarif/HVV-Umland |
| Koleje Dolnośląskie Wrocław–Görlitz/Zgorzelec, DB Regio Szczecin–Angermünde/Berlin, ODEG Kostrzyn/Frankfurt(O)–Berlin | brak (odcinek transgraniczny przewoźnika spoza PKP IC/DB) | cenniki KD i POLREGIO dla relacji międzynarodowych, VBB/Brandenburg |
| KD + Die Länderbahn: ciąg odcinków z Wrocławia Gł., Jeleniej Góry, Legnicy, Bolesławca, Zgorzelca do Drezna Hbf | szacunek (niepotwierdzony): oferta stała „Dresden Promotion" (np. Wrocław Gł. 90 PLN w jedną stronę), `price_verified=false`, bo źródła nie potwierdzają, że oferta jest dziś w sprzedaży | `data/fares/kd_dresden_promotion.json` (odczyt 2026-11-21); bezpośrednie pociągi Zgorzelec–Drezno poza ofertą (§3 ust. 3), inne stacje KD bez ceny |
| Koleje Wielkopolskie, Arriva RP, inne spółki samorządowe w PL | brak | cenniki poszczególnych spółek (dziś tylko POLREGIO/KD/KŚ/KM/KMŁ/SKM/ŁKA) |
| „Przewozy Regionalne" (nazwa w niektórych feedach) | brak | potwierdzić, że to ta sama spółka co POLREGIO (zmiana nazwy), dopiero wtedy dopisać do `PL_REGIONAL_RAIL_KEYWORDS` |
| FlixBus | zapasowe 0,27 zł/km, niepotwierdzone | brak legalnego API w kliencie (nieoficjalne usunięte); cenniki FlixBus nie są publiczne |
| FlixTrain, RegioJet, BlaBlaBus | brak | strony przewoźników; ceny dynamiczne |
| Transport miejski poza 5 miastami PL i 4 miastami DE (np. Drezno, Lipsk, Hanower, Frankfurt, Stuttgart, Katowice, Łódź MPK, Szczecin, Gdańsk) | ryczałt 4 zł (niepotwierdzony) albo brak | taryfy VVO, MDV, GVH, RMV, VVS, KZK GOP, MPK Łódź, ZDiTM, ZTM Gdańsk |
| Loty | poza zakresem (Travelpayouts to API afiliacyjne) | decyzja z planu: bez cen lotów na żywo |

## PKP IC: Karta Polaka (wdrożone 2026-12-18)
Ulga 37% dla posiadaczy ważnej Karty Polaka, tylko bilety jednorazowe w pociągach osobowych, pospiesznych i ekspresowych. Źródło: art. 6 ust. 1 pkt 6 ustawy z 7.09.2007 o Karcie Polaka, tekst jednolity Dz.U. 2026 poz. 76 (https://isap.sejm.gov.pl/isap.nsf/DocDetails.xsp?id=WDU20260000076, sprawdzono 2026-12-18); zgodne z tabelą ulg PKP IC (poz. 21). W profilu: Więcej opcji → ulga PKP → „Karta Polaka” (wybór ręczny, bo nie da się jej wywnioskować). Ulgi się nie sumują: wybierasz jedną. Nie sprawdzono osobno, czy ulga działa na EIC/EIP w naszych cenach (te i tak nie mają u nas cen pasmowych).

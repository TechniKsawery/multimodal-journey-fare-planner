English | Polski: [Polish version](PRICING_GAPS.pl.md)

# Gaps in segment pricing (PL↔DE) — status as of 2026-11-20

Analysis: `core/test/pricing.coverage.test.ts` (a table of 42 segments on typical routes: Lublin–Gelsenkirchen, Lublin–Berlin,
Warsaw–Berlin, Kraków–Hamburg, Wrocław–Dresden). **The segments are synthetic** (agency names and modes use the
Transitous/MOTIS 2 format, coordinates are those of real stations) because `api.transitous.org` is unreachable from the cloud
environment; there are no recorded live responses here. Once someone saves a real `/plan` JSON, it should be added as a fixture
and its agency names compared. The table is not a source of prices — it describes which module prices a segment today, and with what status.

## Fixed (a detection bug; the data was there)

- **`LONG_DISTANCE` (IC/EC in MOTIS 2) was treated like a bus.** `"RAIL" in mode` did not match it, so an IC/EC/DB-IC segment
  lost its PKP/DB/international fare and fell into "unknown local operator". It is now treated as rail
  (`RAIL_MODE_NAMES` in `core/src/routing/motis.ts` and in the oracle `routing/motis_client.py`, with tests on both sides).
  Note: `web/src/search/adapt.ts` has its own set of modes and already avoids this bug — but its own price adapter
  (`web/src/search/pricing.ts`) does not yet use `core/src/routing/pricing.ts` (PR #26), which covers a lot more.

## Can be priced from the data we have (core/pricing.ts), but the UI does not use it yet

PKP IC domestic (TLK/IC bands), PKP IC/DB PL–DE as a single through fare (`international_pl_de`, including the SPI range),
regional and S-Bahn in NRW (eezy.nrw/VRR), city fares (Berlin, Hamburg, Munich, Cologne, Lublin, Warsaw, Kraków,
Poznań, Wrocław), POLREGIO/KD/KŚ domestic, KM/KMŁ/SKM/ŁKA, Zgorzelec–Görlitz, Zasieki–Forst.
Segments with `price_verified=false` (fallback PLN/km, flat 4 PLN) must be treated in the UI as "unconfirmed"
and left out of the total (`priceVerified` / `priceStatus` in `routing/model.ts`).

## Deutschlandticket and BahnCard 100 (profile: `deutschlandticket`, `bahncard: "100"`)

A Deutschlandticket holder (BahnCard 100 includes it) pays EUR 0 extra for local and regional segments in Germany
(RB/RE/S-Bahn/U-Bahn/tram/bus). The scope comes only from bahn.de quotations in `data/fares/deutschlandticket.json::zakres_posiadacza`
(checked 2026-11-20). It does not cover: ICE/IC/EC (DB Fernverkehr), FlixTrain/FlixBus, the MOTIS modes HIGHSPEED_RAIL/LONG_DISTANCE/NIGHT_RAIL/COACH,
the bare `RAIL` mode (it is unknown whether it is local transport) or PL↔DE journeys (the source does not mention Poland). IRE is accepted only with BahnCard 100
(its source names it; the Deutschlandticket page does not). Tourist and heritage trains are excluded in the source, but we cannot recognise them.
BahnCard 100 on DB Fernverkehr trains gives a source-confirmed EUR 0 (quotation in the same file). The price of the subscription itself: `cena_miesieczna`.

## Real data gaps (no guessing — what must be verified)

| Operator / route | Today | Source to verify |
|---|---|---|
| DB Fernverkehr (ICE/IC) in Germany | Flexpreis model (regression), always an "estimate" | DB prices are dynamic and bahn.de blocks bots; a decision is needed: show a "from–to" range instead of a single amount, or leave it unconfirmed. Since 2026-12-04 the 200–300 km band is corrected (EUR 97 → 82) using 4 real bahn.de prices; the other bands are uncorrected, no samples |
| PKP IC EC/EIC/EIP domestic | TLK/IC bands as an estimate | PKP IC price list per route (intercity.pl) |
| PKP IC / DB Warsaw–Berlin and other PL–DE | category by straight-line distance, estimate | "International ticket" / SPI PL–DE offers on intercity.pl and bahn.de, per route |
| DB Fernverkehr: 200–300 km band = EUR 97 (e.g. Hamburg→Münster) | value from the regression 46 + 0.17 EUR/km (`data/fares/db_flexpreis.json`), consistent with the code but above the only sample in this band (Berlin–Hamburg 285 km: EUR 80–90). Beta result of 2026-12-04: looks too high | not changed without a source; needs a dated sample of Flexpreis prices for 200–300 km routes (e.g. Hamburg–Münster, Hannover–Köln), or a decision to show "from–to" ranges |
| DB Regio, ODEG, metronom, trilex, Die Länderbahn outside NRW and city areas | none (EUR 0 only for a Deutschlandticket/BahnCard 100 holder, see above) | state tariffs: VBB (Berlin-Brandenburg), VVO/Sachsentarif, Niedersachsentarif/HVV-Umland |
| Koleje Dolnośląskie Wrocław–Görlitz/Zgorzelec, DB Regio Szczecin–Angermünde/Berlin, ODEG Kostrzyn/Frankfurt (Oder)–Berlin | none (a cross-border segment of an operator other than PKP IC/DB) | KD and POLREGIO price lists for international routes, VBB/Brandenburg |
| KD + Die Länderbahn: through segments from Wrocław Gł., Jelenia Góra, Legnica, Bolesławiec, Zgorzelec to Dresden Hbf | estimate (unconfirmed): the fixed "Dresden Promotion" offer (e.g. Wrocław Gł. PLN 90 one way), `price_verified=false` because the sources do not confirm the offer is on sale today | `data/fares/kd_dresden_promotion.json` (read 2026-11-21); direct Zgorzelec–Dresden trains are outside the offer (§3 para. 3), other KD stations have no price |
| Koleje Wielkopolskie, Arriva RP, other regional-government operators in Poland | none | price lists of the individual operators (today only POLREGIO/KD/KŚ/KM/KMŁ/SKM/ŁKA) |
| "Przewozy Regionalne" (name used in some feeds) | none | confirm it is the same company as POLREGIO (a rename) before adding it to `PL_REGIONAL_RAIL_KEYWORDS` |
| FlixBus | fallback PLN 0.27/km, unconfirmed | no legal API in the client (the unofficial one was removed); FlixBus price lists are not public |
| FlixTrain, RegioJet, BlaBlaBus | none | operator websites; dynamic prices |
| Local transport outside 5 Polish and 4 German cities (e.g. Dresden, Leipzig, Hanover, Frankfurt, Stuttgart, Katowice, Łódź MPK, Szczecin, Gdańsk) | flat PLN 4 (unconfirmed) or none | tariffs of VVO, MDV, GVH, RMV, VVS, KZK GOP, MPK Łódź, ZDiTM, ZTM Gdańsk |
| Flights | out of scope (Travelpayouts is an affiliate API) | planning decision: no live flight prices |

## PKP IC: Karta Polaka (implemented 2026-12-18)

A 37% discount for holders of a valid Karta Polaka (Pole's Card), single tickets only, on stopping, fast and express trains. Source: Art. 6(1)(6) of the Act of 7 September 2007 on the Karta Polaka, consolidated text Dz.U. 2026 item 76 (https://isap.sejm.gov.pl/isap.nsf/DocDetails.xsp?id=WDU20260000076, checked 2026-12-18); consistent with the PKP IC discount table (item 21). In the profile: More options → PKP discount → "Karta Polaka" (a manual choice, since it cannot be inferred). Discounts do not stack: you pick one. We did not separately check whether the discount applies to EIC/EIP at our prices (those have no band prices here anyway).

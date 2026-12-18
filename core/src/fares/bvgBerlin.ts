// Port of fares/bvg_berlin.py: BVG/VBB Berlin time tariff (AB / ABC).
import table from "../../../data/fares/bvg_berlin.json";
import { ValueError, formatFixed } from "../pyCompat";
import { bezplatneDziecko, dzieckoPonizej6 } from "./dzieciDo6";
import { Carrier, PriceType, type PriceEstimate, type Segment, type Table } from "./model";
import { pickTicket, sortedTickets } from "./timed";

const TABLE: Table = table;
const BILETY = sortedTickets(TABLE);
const TARYFA_2027 = TABLE["taryfa_od_2027"] as Table;
const BILETY_2027 = sortedTickets(TARYFA_2027);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Price list for the travel day: from the VBB price change (1.01.2027) the new prices; without a date (or with a malformed one) the 2026 list stays, so the result does not depend on the clock. */
function priceList(travelDate: string | null): { bilety: Table[]; zrodlo: Table; rok: string } {
  if (travelDate && travelDate >= TARYFA_2027["obowiazuje_od"] && ISO_DATE.test(travelDate)) {
    return { bilety: BILETY_2027, zrodlo: TARYFA_2027, rok: "2027" };
  }
  return { bilety: BILETY, zrodlo: TABLE, rok: "2026" };
}

/** For a leg in zone C (strefa "ABC", e.g. BER airport) only the ABC ticket is valid. */
function chooseTicket(durationMin: number, strefa: string | null, bilety: Table[]): Table {
  if (strefa === "ABC") {
    const abc = bilety.find((b) => b["strefa"] === "ABC");
    if (!abc) throw new Error("StopIteration");
    return abc;
  }
  return pickTicket(bilety, durationMin);
}

const pl = (kwota: number): string => formatFixed(kwota, 2).replace(".", ",");

/** Hint about cheaper multi-ride tickets; description only, the ride amount stays the single-ticket price. */
function wskazowkaWielokrotna(bilet: Table, ulgowy: boolean): string {
  const klucz = ulgowy ? "ulgowy" : "normalny";
  const czesci: string[] = [];
  const cztery = bilet["cztery_przejazdy"]?.[klucz];
  if (cztery !== undefined && cztery !== null) {
    czesci.push(`4-Fahrten-Karte ${pl(cztery)} € (ok. ${pl(cztery / 4)} € za przejazd)`);
  }
  const doba = bilet["doba"]?.[klucz];
  if (doba !== undefined && doba !== null) czesci.push(`24-Stunden-Karte ${pl(doba)} €`);
  if (czesci.length === 0) return "";
  return " Przy kilku przejazdach taniej: " + czesci.join(" lub ") + ".";
}

export function estimate(segment: Segment): PriceEstimate {
  if (segment.carrier !== Carrier.BVG_BERLIN) {
    throw new ValueError(`nieprawidłowy przewoźnik dla kalkulatora BVG Berlin: ${segment.carrier}`);
  }
  if (segment.ride_duration_min === null) {
    throw new ValueError("BVG Berlin (taryfa czasowa): ride_duration_min jest wymagane");
  }
  if (dzieckoPonizej6(segment)) return bezplatneDziecko(segment, TABLE);

  const duration = segment.ride_duration_min;
  const { bilety, zrodlo, rok } = priceList(segment.travel_date);
  const bilet = chooseTicket(duration, segment.tariff_zone, bilety);
  const schwerbehindert = segment.discounts.bvg_berlin_schwerbehindert;
  const age = segment.discounts.age;
  const wiekUlgowy = age !== null && 6 <= age && age <= 14;
  const ulgowy = segment.discounts.bvg_berlin_ulgowy || wiekUlgowy;
  let amount: number;
  let typBiletu: string;
  if (schwerbehindert) {
    amount = 0.0;
    typBiletu = "bezpłatny (Schwerbehindertenausweis + Wertmarke)";
  } else if (ulgowy) {
    amount = bilet["ulgowy"];
    typBiletu = "ulgowy (Ermäßigungstarif)";
  } else {
    amount = bilet["normalny"];
    typBiletu = "normalny";
  }
  const przekroczono = duration > bilet["wazny_min"];

  return {
    carrier: Carrier.BVG_BERLIN,
    amount,
    currency: TABLE["waluta"],
    price_type: przekroczono ? PriceType.ESTIMATE : PriceType.OFFICIAL,
    breakdown: {
      relacja: `${segment.origin} <-> ${segment.destination}`,
      czas_jazdy_min: duration,
      bilet_wazny_min: bilet["wazny_min"],
      typ_biletu: typBiletu,
      strefa: bilet["strefa"] ?? "AB",
      zrodlo_url: zrodlo["zrodlo_url"] ?? null,
      data_weryfikacji: zrodlo["data_weryfikacji"] ?? null,
    },
    notes:
      `Taryfa BVG/VBB Berlin (${TABLE["nazwa_przewoznika"]}, ważna od 1.01.${rok}): dobrano ` +
      `bilet ${bilet["strefa"]} (ważny ${bilet["wazny_min"]} min).` +
      (segment.tariff_zone === "ABC"
        ? " Odcinek zaczyna się lub kończy w strefie C (lotnisko BER) — bilet AB tam nie " +
          "obowiązuje, potrzebny ABC."
        : "") +
      (przekroczono
        ? ` Czas jazdy (${formatFixed(duration, 0)} min) przekracza najdłuższy dostępny ` +
          `bilet (${bilet["wazny_min"]} min) — cena to szacunek.`
        : "") +
      (amount > 0 ? wskazowkaWielokrotna(bilet, ulgowy) : "") +
      (wiekUlgowy && !segment.discounts.bvg_berlin_ulgowy && !schwerbehindert
        ? " Taryfa ulgowa z wieku (Ermäßigungstarif 6-14 lat)."
        : ""),
  };
}

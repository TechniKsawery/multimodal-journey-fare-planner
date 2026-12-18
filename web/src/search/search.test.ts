import { describe, expect, it } from "vitest";
import { arriveDayOffset, buildResults, cleanNote, isValidItinerary, walksOf } from "./adapt";
import { toDiscountProfile } from "./profile";
import { activeAssumptions } from "./assumptions";
import { eicDomestic, iceDomestic, icDomestic, impossible, mixed } from "./fixtures/poznan-berlin";
import type { Profile } from "../types";

const none: Profile = { status: 'none', idCountry: 'pl', age: 30, bahncard: 'none' };
const student: Profile = { status: 'student', idCountry: 'pl', age: 21, bahncard: 'none' };

describe("toDiscountProfile", () => {
  it("applies the student relief only for a Polish ID and age <= 26", () => {
    expect(toDiscountProfile(student).pkp_ulga_kod).toBe("student_do_26_lat_doktorant_do_35_lat");
    expect(toDiscountProfile({ ...student, age: 30 }).pkp_ulga_kod).toBe("brak");
    expect(toDiscountProfile({ ...student, idCountry: "de" }).pkp_ulga_kod).toBe("brak");
  });
});

describe("buildResults", () => {
  it("prices a Polish IC with the official band table and the student relief", () => {
    const [r] = buildResults([icDomestic], student);
    const leg = r.legs[0];
    expect(leg.status).toBe("ceiling"); // verified band table (2026-11-21): the list price is the maximum before promotions
    expect(leg.reason).toBeUndefined();
    expect(leg.sourceUrl).toMatch(/^https:\/\/www\.intercity\.pl\//);
    const [plain] = buildResults([icDomestic], none);
    expect(leg.price!).toBeCloseTo(plain.legs[0].price! * 0.49, 1);
  });

  it("never prices EIC/EIP without a sourced tariff: unconfirmed, no amount, no total", () => {
    const [r] = buildResults([eicDomestic], student);
    expect(r.legs[0].price).toBeUndefined();
    expect(r.legs[0].status).toBe("unconfirmed");
    expect(r.legs[0].reason).toBe("coreFallback");
    expect(r.legs[0].note).toMatch(/EIC/);
    expect(r.noPrice).toBe(true);
    expect(r.tag).not.toBe("cheapest");
  });

  it("prices a domestic DB leg as an estimate in EUR, BahnCard lowers it", () => {
    const [a] = buildResults([iceDomestic], none);
    const [b] = buildResults([iceDomestic], { ...none, bahncard: "50" });
    expect(a.legs[0].currency).toBe("EUR");
    expect(a.legs[0].status).toBe("estimate");
    expect(b.legs[0].price!).toBeCloseTo(a.legs[0].price! / 2, 1);
    expect(a.totalPln).toBeGreaterThan(a.legs[0].price!); // converted to PLN
  });

  it("mixed PL-DE trip: priced where certain, the rest is explicitly unconfirmed and out of the sum", () => {
    const [r] = buildResults([mixed], student);
    expect(r.legs.map((l) => l.status)).toEqual(["ceiling", "unconfirmed", "unconfirmed"]);
    expect(r.legs[1].price).toBeUndefined();
    expect(r.legs[1].reason).toBe("coreFallback");
    expect(r.partial).toBe(true);
    expect(r.noPrice).toBe(false);
    expect(r.totalPln).toBe(r.legs[0].price);
    expect(r.status).toBe("unconfirmed");
    expect(r.transfers).toHaveLength(2);
    expect(r.transfers[0].minutes).toBe(20);
    expect(r.transfers[0].risk).toBe("ok"); // 20 min: below core's 30 min walk estimate, but not warned in the UI
    expect(r.pricedLegs).toBe(1);
    expect(r.totalLegs).toBe(3);
    expect(r.legs[0].depart).toBe("07:10"); // 06:10Z shown in Europe/Warsaw
  });

  it("re-prices from the same raw data when the profile changes", () => {
    const a = buildResults([icDomestic], none)[0].totalPln;
    const b = buildResults([icDomestic], student)[0].totalPln;
    expect(b).toBeLessThan(a);
  });

  it("keeps a too-short transfer visible (warned, untagged) and drops malformed entries", () => {
    const [imp] = buildResults([impossible], none);
    expect(imp.transfers[0].risk).toBe("tight");
    expect(imp.tag).toBeUndefined();
    expect(buildResults([null, {}, { legs: [], startTime: "x" }, { startTime: "x", legs: [{ mode: "RAIL" }] }], none)).toHaveLength(0);
    expect(isValidItinerary(mixed)).toBe(true);
  });

  it("tags the cheapest and the fastest only when justified", () => {
    const res = buildResults([icDomestic, eicDomestic], none);
    const tags = Object.fromEntries(res.map((r) => [r.legs[0].carrier, r.tag]));
    expect(tags["PKP Intercity IC 1310"]).toBe("cheapest");
    expect(res.some((r) => r.tag === "fastest")).toBe(true);
  });
});

describe("robustness against odd real-world data", () => {
  it("handles missing tz/agency, extra keys and a walk-only itinerary without throwing", () => {
    const odd = {
      startTime: "2026-11-23T06:10:00+01:00",
      endTime: "2026-11-23T09:40:00+01:00",
      duration: 1,
      transfers: 0,
      extra: { x: 1 },
      legs: [
        { mode: "WALK", from: { name: "START", lat: 51.2, lon: 22.5 }, to: { name: "Lublin", lat: 51.2, lon: 22.5, stopId: "a" }, startTime: "2026-11-23T06:10:00+01:00", endTime: "2026-11-23T06:15:00+01:00", duration: 1, distance: 300 },
        { mode: "LONG_DISTANCE", from: { name: "Lublin", lat: 51.23, lon: 22.57 }, to: { name: "Berlin Hbf", lat: 52.52, lon: 13.37 }, startTime: "2026-11-23T06:20:00+01:00", endTime: "2026-11-23T09:40:00+01:00", duration: 1, agencyName: null, routeShortName: null, tripId: "t" },
      ],
    };
    const walkOnly = { ...odd, legs: [odd.legs[0]] };
    const res = buildResults([odd, walkOnly, 5, undefined], student);
    expect(res).toHaveLength(1);
    expect(["estimate", "unconfirmed"]).toContain(res[0].legs[0].status);
  });
});

describe("BahnCard 100", () => {
  it("makes a domestic DB leg free (core multiplier 0.0) and is passed to core as '100'", () => {
    expect(toDiscountProfile({ ...none, bahncard: "100" }).bahncard).toBe("100");
    expect(toDiscountProfile({ ...none, deutschlandticket: true }).deutschlandticket).toBe(true);
    expect(toDiscountProfile(none).deutschlandticket).toBe(false);
    const [r] = buildResults([iceDomestic], { ...none, bahncard: "100" });
    expect(r.legs[0].price).toBe(0);
  });
});

describe("fully priced filtering and recommendations", () => {
  it("distinguishes fully priced itineraries from partial/unpriced ones", () => {
    const res = buildResults([icDomestic, mixed, eicDomestic], student);
    const fullyPriced = res.filter((it) => !it.partial && !it.noPrice);
    expect(fullyPriced.map((it) => it.legs[0].carrier)).toEqual(["PKP Intercity IC 1310"]);

    const partialOrUnpriced = res.filter((it) => it.partial || it.noPrice);
    expect(partialOrUnpriced.length).toBe(2);
  });
});

describe("no invented prices for legs without a sourced tariff", () => {
  const leg = (from: string, to: string, agencyName: string, routeShortName: string, mode: string) => ({
    startTime: "2026-11-23T15:15:00Z",
    endTime: "2026-11-23T17:20:00Z",
    duration: 7500,
    transfers: 0,
    legs: [
      {
        mode,
        from: { name: from, lat: 51.2, lon: 22.5, tz: "Europe/Warsaw" },
        to: { name: to, lat: 52.1, lon: 20.9, tz: "Europe/Warsaw" },
        startTime: "2026-11-23T15:15:00Z",
        endTime: "2026-11-23T17:20:00Z",
        duration: 7500,
        agencyName,
        routeShortName,
      },
    ],
  });

  it("leaves FlixBus unconfirmed (no per-km rate without a source)", () => {
    const [r] = buildResults([leg("Lublin, Bus Station", "Warsaw, Chopin Airport", "FlixBus-eu", "FlixBus 1252", "COACH")], none);
    expect(r.legs[0].price).toBeUndefined();
    expect(r.legs[0].status).toBe("unconfirmed");
  });

  it("leaves NEB RB26 Kostrzyn-Berlin unconfirmed (table not in data/)", () => {
    const [r] = buildResults([leg("Kostrzyn", "S+U Lichtenberg Bhf (Berlin)", "NEB Niederbarnimer Eisenbahn", "RB26", "REGIONAL_RAIL")], none);
    expect(r.legs[0].price).toBeUndefined();
    expect(r.legs[0].status).toBe("unconfirmed");
  });
});

import { BOOL_FIELDS, FIELDS_WITH_OTHER_CONTROL } from './extraOptions';
import { defaultProfile } from '../../../core/src/fares/model';

describe('more options', () => {
  it('every DiscountProfile field has a control or an explicit exception', () => {
    const covered = new Set<string>([...BOOL_FIELDS.map((f) => f.key), ...FIELDS_WITH_OTHER_CONTROL]);
    expect(Object.keys(defaultProfile()).filter((k) => !covered.has(k))).toEqual([]);
  });
  it('manual choices win over defaults, unknown or mistyped ones are ignored', () => {
    const base = { status: 'none' as const, idCountry: 'pl' as const, age: 30, bahncard: 'none' as const };
    expect(toDiscountProfile(base).ztm_lublin_ulgowy).toBe(false);
    const d = toDiscountProfile({ ...base, overrides: { ztm_lublin_ulgowy: true, pkp_ulga_kod: 'emeryci_rencisci_2_przejazdy_rok', nope: true, mpk_krakow_ulgowy: 'x', age: 5 as unknown as boolean } });
    expect(d.ztm_lublin_ulgowy).toBe(true);
    expect(d.pkp_ulga_kod).toBe('emeryci_rencisci_2_przejazdy_rok');
    expect(d.mpk_krakow_ulgowy).toBe(false);
    expect(d.age).toBe(30);
    expect('nope' in d).toBe(false);
  });
});

import { warningsFor } from '../../../core/src/fares/foreignerEligibility';

describe('eligibility warnings', () => {
  const stud = { status: 'student' as const, idCountry: 'pl' as const, age: 22, bahncard: 'none' as const };
  it('no citizenship given -> nothing to warn about', () => {
    expect(warningsFor(toDiscountProfile(stud))).toEqual([]);
  });
  it('non-EU student gets the PKP warning, Polish citizen none', () => {
    expect(warningsFor(toDiscountProfile({ ...stud, citizenship: 'poza_UE' })).map((m) => m.key)).toEqual(['foreign.pkp_non_eu']);
    expect(warningsFor(toDiscountProfile({ ...stud, citizenship: 'PL' }))).toEqual([]);
  });
  it('a foreign student card plus a city discount warns about that city only', () => {
    const keys = warningsFor(toDiscountProfile({ ...stud, idCountry: 'de', overrides: { ztm_poznan_ulgowy: true } })).map((m) => m.key);
    expect(keys).toContain('foreign.poznan');
    expect(keys).not.toContain('foreign.krakow');
  });
});

describe("cleanNote / arriveDayOffset", () => {
  it("removes internal file and field names from notes, keeps the content", () => {
    const n = cleanNote(
      "Podział wg linii prostej — patrz _uwaga_bahncard w danych źródłowych i BORDER_CROSSING_PL_DE w routing/pricing.py.",
    );
    expect(n).toBe("Podział wg linii prostej.");
    expect(cleanNote('Super Promo (przedział w breakdown["zakres_cen"], gdy relacja jest w cenniku SPI).')).not.toMatch(/breakdown|zakres_cen/);
    expect(cleanNote("Cena wg data/fares/pkp_intercity.json oraz reszta.")).not.toMatch(/\.json/);
    expect(cleanNote("TLK/IC 2. klasy — patrz pole _zrodlo w data/fares/pkp_intercity.json. Nie obejmuje promocji.")).toBe("TLK/IC 2. klasy. Źródło: cennik usług przewozowych PKP Intercity (intercity.pl). Nie obejmuje promocji.");
    expect(cleanNote("Zwykła notatka o cenie 12 PLN.")).toBe("Zwykła notatka o cenie 12 PLN.");
    expect(cleanNote("(Preisstufe A/B), patrz data/fares/vrr_eezy.json.")).toBe("(Preisstufe A/B). Źródło: Preistabelle VRR 2026 (vrr.de).");
  });
  it("counts calendar days between departure and arrival in local time zones", () => {
    expect(arriveDayOffset("2026-12-04T19:25:00Z", "Europe/Warsaw", "2026-12-05T06:10:00Z", "Europe/Berlin")).toBe(1);
    expect(arriveDayOffset("2026-12-04T08:00:00Z", "Europe/Warsaw", "2026-12-04T16:00:00Z", "Europe/Berlin")).toBe(0);
  });
});

describe("BahnCard tip on the result card", () => {
  it("suggests a card for a DB leg (values straight from core/cards.ts, trips a year assumed)", () => {
    const [r] = buildResults([iceDomestic], none);
    expect(r.bahncardTip).toBeDefined();
    const tip = r.bahncardTip!;
    expect(tip.name).toBe("BahnCard 25");
    expect(tip.currency).toBe("EUR");
    expect(tip.journeysPerYear).toBe(2);
    expect(tip.withCard).toBeLessThan(tip.without);
    expect(tip.savingYear).toBeGreaterThan(0);
  });
  it("shows no tip when the user already owns BahnCard 50 or a BahnCard 100", () => {
    expect(buildResults([iceDomestic], { ...none, bahncard: "50" })[0].bahncardTip).toBeUndefined();
    expect(buildResults([iceDomestic], { ...none, bahncard: "100" })[0].bahncardTip).toBeUndefined();
  });
  it("shows no tip for a connection without a DB Fernverkehr leg", () => {
    expect(buildResults([icDomestic], none)[0].bahncardTip).toBeUndefined();
  });
});

describe("walksOf", () => {
  it("reads walking sections from the answer and drops sub-minute ones", () => {
    const base = { name: "X", lat: 52, lon: 14, tz: "Europe/Berlin" };
    const it = {
      startTime: "2026-11-23T06:00:00Z",
      endTime: "2026-11-23T08:00:00Z",
      legs: [
        { mode: "WALK", from: { ...base, name: "Dom" }, to: { ...base, name: "Dworzec" }, startTime: "2026-11-23T06:00:00Z", endTime: "2026-11-23T06:10:00Z", duration: 600, distance: 740 },
        { mode: "RAIL", from: { ...base, name: "Dworzec" }, to: { ...base, name: "Cel" }, startTime: "2026-11-23T06:10:00Z", endTime: "2026-11-23T07:50:00Z" },
        { mode: "WALK", from: { ...base, name: "Cel" }, to: { ...base, name: "Cel" }, startTime: "2026-11-23T07:50:00Z", endTime: "2026-11-23T07:50:20Z", duration: 20 },
        { mode: "WALK", from: { ...base, name: "Cel" }, to: { ...base, name: "Hotel" }, startTime: "2026-11-23T07:50:20Z", endTime: "2026-11-23T07:55:20Z" },
      ],
    };
    expect(walksOf(it)).toEqual([
      { before: 0, from: "Dom", to: "Dworzec", minutes: 10, meters: 740 },
      { before: 1, from: "Cel", to: "Hotel", minutes: 5, meters: undefined },
    ]);
  });
  it("is attached to built itineraries", () => {
    const [r] = buildResults([mixed], none);
    expect(r.walks?.some((w) => w.minutes === 5 && w.before === 1)).toBe(true);
  });
});

describe("assumptions (age-only discounts)", () => {
  const kid: Profile = { status: 'none', idCountry: 'pl', age: 10, bahncard: 'none' };
  it("warns when the PKP price rests on the age-only youth relief", () => {
    const [r] = buildResults([icDomestic], kid);
    expect(r.assumptions).toEqual(["pkpYouth"]);
    expect(r.legs[0].assumptions).toEqual(["pkpYouth"]);
  });
  it("no warning for an adult, a confirmed pupil, or a hand-picked relief", () => {
    expect(buildResults([icDomestic], none)[0].assumptions).toBeUndefined();
    expect(buildResults([icDomestic], { ...kid, status: 'pupil' })[0].assumptions).toBeUndefined();
    expect(buildResults([icDomestic], { ...kid, overrides: { pkp_ulga_kod: 'dzieci_mlodziez_szkolna_do_24_lat' } })[0].assumptions).toBeUndefined();
  });
  it("no warning on a leg the assumption does not change (DB leg, same price with or without)", () => {
    const [r] = buildResults([iceDomestic], kid);
    expect(r.assumptions).toBeUndefined();
  });
  it("lists the active rules per profile", () => {
    const keys = (p: Profile) => activeAssumptions(p).map((r) => r.key);
    expect(keys({ ...kid, age: 12 })).toEqual(["pkpYouth", "wroclawPupil", "lublinPupil", "zvonPupil"]);
    expect(keys({ ...kid, age: 16 })).toEqual(["pkpYouth", "wroclawPupil", "lublinPupil", "krakowPupil", "warszawaPupil"]);
    expect(keys({ ...kid, age: 16, overrides: { mpk_krakow_ulgowy: false } })).not.toContain("krakowPupil");
    expect(keys({ ...kid, age: 16, overrides: { ztm_warszawa_ulgowy: false } })).not.toContain("warszawaPupil");
    expect(keys({ ...kid, age: 3 })).toEqual(["zvonPupil"]);
    expect(keys({ ...kid, age: 30 })).toEqual([]);
    expect(keys({ ...kid, overrides: { mpk_wroclaw_bezplatny: false } })).not.toContain("wroclawPupil");
  });
});
